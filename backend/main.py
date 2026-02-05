from fastapi import FastAPI, HTTPException
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives import hashes, hmac
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.backends import default_backend
import os
import base64

app = FastAPI(title="Secure File-Sharing Backend", version="1.0.0")

# Password Hashing with PBKDF2HMAC
def hash_password(password: str):
    """
    Generate a unique 16-byte salt for every user and hash the password.
    Returns (salt, key) - both should be stored in the 'users' table.
    """
    salt = os.urandom(16)
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=100000,
    )
    key = kdf.derive(password.encode())
    return salt, key

def verify_password(password: str, salt: bytes, stored_key: bytes) -> bool:
    """
    Verify a password against stored salt and key.
    """
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=100000,
    )
    try:
        kdf.verify(password.encode(), stored_key)
        return True
    except Exception:
        return False

@app.post("/hash_password")
async def hash_password_endpoint(password: str):
    """
    Hash a password using PBKDF2HMAC.
    Returns base64-encoded salt and key.
    """
    try:
        salt, key = hash_password(password)
        return {
            "salt": base64.b64encode(salt).decode(),
            "key": base64.b64encode(key).decode()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/verify_password")
async def verify_password_endpoint(password: str, salt: str, key: str):
    """
    Verify a password against stored salt and key (base64-encoded).
    """
    try:
        salt_bytes = base64.b64decode(salt)
        key_bytes = base64.b64decode(key)
        is_valid = verify_password(password, salt_bytes, key_bytes)
        return {"valid": is_valid}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# AES-256-GCM Encryption/Decryption
@app.post("/encrypt")
async def encrypt_data(data: str, key: str):
    """
    Encrypt data using AES-256-GCM.
    """
    try:
        key_bytes = base64.b64decode(key)
        if len(key_bytes) != 32:
            raise HTTPException(status_code=400, detail="Key must be 32 bytes (256 bits)")
        
        iv = os.urandom(12)  # GCM standard IV size
        cipher = Cipher(algorithms.AES(key_bytes), modes.GCM(iv), backend=default_backend())
        encryptor = cipher.encryptor()
        ciphertext = encryptor.update(data.encode()) + encryptor.finalize()
        tag = encryptor.tag
        
        return {
            "ciphertext": base64.b64encode(ciphertext).decode(),
            "iv": base64.b64encode(iv).decode(),
            "tag": base64.b64encode(tag).decode()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/decrypt")
async def decrypt_data(ciphertext: str, key: str, iv: str, tag: str):
    """
    Decrypt data using AES-256-GCM.
    """
    try:
        key_bytes = base64.b64decode(key)
        iv_bytes = base64.b64decode(iv)
        tag_bytes = base64.b64decode(tag)
        ciphertext_bytes = base64.b64decode(ciphertext)
        
        cipher = Cipher(algorithms.AES(key_bytes), modes.GCM(iv_bytes, tag_bytes), backend=default_backend())
        decryptor = cipher.decryptor()
        plaintext = decryptor.update(ciphertext_bytes) + decryptor.finalize()
        
        return {"plaintext": plaintext.decode()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# SHA-256 Hashing
@app.post("/hash")
async def hash_data(data: str):
    """
    Compute SHA-256 hash of data.
    """
    try:
        digest = hashes.Hash(hashes.SHA256(), backend=default_backend())
        digest.update(data.encode())
        hash_value = digest.finalize()
        return {"hash": base64.b64encode(hash_value).decode()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# HMAC for integrity
@app.post("/hmac")
async def hmac_data(data: str, key: str):
    """
    Compute HMAC-SHA256 for data integrity.
    """
    try:
        key_bytes = base64.b64decode(key)
        h = hmac.HMAC(key_bytes, hashes.SHA256(), backend=default_backend())
        h.update(data.encode())
        signature = h.finalize()
        return {"hmac": base64.b64encode(signature).decode()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# RSA Key Generation (for key sharing)
@app.post("/generate_rsa_keypair")
async def generate_rsa_keypair():
    """
    Generate RSA keypair for secure key sharing.
    """
    try:
        private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048,
            backend=default_backend()
        )
        public_key = private_key.public_key()
        
        private_pem = private_key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption()
        )
        public_pem = public_key.public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo
        )
        
        return {
            "private_key": private_pem.decode(),
            "public_key": public_pem.decode()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# RSA Encryption/Decryption (for key sharing)
@app.post("/rsa_encrypt")
async def rsa_encrypt(data: str, public_key_pem: str):
    """
    Encrypt data with RSA public key.
    """
    try:
        public_key = serialization.load_pem_public_key(
            public_key_pem.encode(),
            backend=default_backend()
        )
        ciphertext = public_key.encrypt(
            data.encode(),
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None
            )
        )
        return {"ciphertext": base64.b64encode(ciphertext).decode()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/rsa_decrypt")
async def rsa_decrypt(ciphertext: str, private_key_pem: str):
    """
    Decrypt data with RSA private key.
    """
    try:
        private_key = serialization.load_pem_private_key(
            private_key_pem.encode(),
            password=None,
            backend=default_backend()
        )
        ciphertext_bytes = base64.b64decode(ciphertext)
        plaintext = private_key.decrypt(
            ciphertext_bytes,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None
            )
        )
        return {"plaintext": plaintext.decode()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# RSA Signing (Digital Signatures)
@app.post("/sign")
async def sign_data(data: str, private_key_pem: str):
    """
    Sign data using RSA private key (PSS padding).
    """
    try:
        private_key = serialization.load_pem_private_key(
            private_key_pem.encode(),
            password=None,
            backend=default_backend()
        )
        signature = private_key.sign(
            data.encode(),
            padding.PSS(
                mgf=padding.MGF1(hashes.SHA256()),
                salt_length=padding.PSS.MAX_LENGTH
            ),
            hashes.SHA256()
        )
        return {"signature": base64.b64encode(signature).decode()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/verify")
async def verify_signature(data: str, signature: str, public_key_pem: str):
    """
    Verify RSA-PSS signature.
    """
    try:
        public_key = serialization.load_pem_public_key(
            public_key_pem.encode(),
            backend=default_backend()
        )
        signature_bytes = base64.b64decode(signature)
        public_key.verify(
            signature_bytes,
            data.encode(),
            padding.PSS(
                mgf=padding.MGF1(hashes.SHA256()),
                salt_length=padding.PSS.MAX_LENGTH
            ),
            hashes.SHA256()
        )
        return {"valid": True}
    except Exception as e:
        return {"valid": False, "error": str(e)}

# Merkle Tree Implementation
def compute_merkle_root(leaves: list[bytes]) -> bytes:
    """
    Recursively compute Merkle root from leaves.
    """
    if not leaves:
        return b""
    if len(leaves) == 1:
        return leaves[0]
    
    new_level = []
    for i in range(0, len(leaves), 2):
        left = leaves[i]
        right = leaves[i+1] if i+1 < len(leaves) else leaves[i]
        
        digest = hashes.Hash(hashes.SHA256(), backend=default_backend())
        digest.update(left + right)
        new_level.append(digest.finalize())
    
    return compute_merkle_root(new_level)

def get_merkle_proof(leaves: list[bytes], index: int) -> list[dict]:
    """
    Generate a Merkle proof for a leaf at a given index.
    """
    if len(leaves) <= 1:
        return []

    new_level = []
    proof = []
    
    # If index is even, the sibling is index + 1
    # If index is odd, the sibling is index - 1
    sibling_index = index + 1 if index % 2 == 0 else index - 1
    
    if sibling_index < len(leaves):
        proof.append({
            "position": "left" if index % 2 != 0 else "right",
            "hash": base64.b64encode(leaves[sibling_index]).decode()
        })
    else:
        # If no sibling (odd number of nodes), the node is promoted (duplicated in simple impl)
        proof.append({
            "position": "right",
            "hash": base64.b64encode(leaves[index]).decode()
        })

    for i in range(0, len(leaves), 2):
        left = leaves[i]
        right = leaves[i+1] if i+1 < len(leaves) else leaves[i]
        digest = hashes.Hash(hashes.SHA256(), backend=default_backend())
        digest.update(left + right)
        new_level.append(digest.finalize())

    return proof + get_merkle_proof(new_level, index // 2)

@app.post("/merkle_root")
async def get_merkle_root_api(chunks: list[str]):
    """
    Compute Merkle root for a list of data chunks (base64 encoded).
    """
    try:
        leaf_hashes = []
        for chunk in chunks:
            digest = hashes.Hash(hashes.SHA256(), backend=default_backend())
            digest.update(base64.b64decode(chunk))
            leaf_hashes.append(digest.finalize())
        
        root = compute_merkle_root(leaf_hashes)
        return {"merkle_root": base64.b64encode(root).decode()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/merkle_proof")
async def generate_merkle_proof_api(chunks: list[str], index: int):
    """
    Generate Merkle proof for a chunk index.
    """
    try:
        leaf_hashes = []
        for chunk in chunks:
            digest = hashes.Hash(hashes.SHA256(), backend=default_backend())
            digest.update(base64.b64decode(chunk))
            leaf_hashes.append(digest.finalize())
        
        proof = get_merkle_proof(leaf_hashes, index)
        return {"proof": proof}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/verify_merkle_proof")
async def verify_merkle_proof_api(leaf: str, proof: list[dict], root: str):
    """
    Verify a Merkle proof.
    """
    try:
        current_hash = hashes.Hash(hashes.SHA256(), backend=default_backend())
        current_hash.update(base64.b64decode(leaf))
        h = current_hash.finalize()
        
        for p in proof:
            sibling_hash = base64.b64decode(p["hash"])
            digest = hashes.Hash(hashes.SHA256(), backend=default_backend())
            if p["position"] == "left":
                digest.update(sibling_hash + h)
            else:
                digest.update(h + sibling_hash)
            h = digest.finalize()
            
        return {"valid": base64.b64encode(h).decode() == root}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

import pandas as pd
from sklearn.ensemble import IsolationForest

# Anomaly Detection Service
@app.post("/detect_anomalies")
async def detect_anomalies(logs: list[dict]):
    """
    Detect anomalous access patterns in logs using Isolation Forest.
    Expects log format: [{"user_id": "...", "hour": 14, "ip_int": 12345, "action_type": 1, ...}]
    """
    try:
        if not logs:
            return {"anomalies": []}
            
        df = pd.DataFrame(logs)
        
        # Features for detection (example: hour of day, action type, numerical IP prefix)
        # In a real app, we'd pre-process these better.
        features = df[['hour', 'ip_int', 'action_type']]
        
        # Train Isolation Forest
        model = IsolationForest(contamination=0.1, random_state=42)
        df['anomaly_score'] = model.fit_predict(features)
        
        # -1 indicates an anomaly
        anomalies = df[df['anomaly_score'] == -1].to_dict(orient='records')
        
        return {
            "total_logs": len(logs),
            "anomalies_found": len(anomalies),
            "anomalies": anomalies
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
