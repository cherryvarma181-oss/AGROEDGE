from cryptography.fernet import Fernet
from app.config.settings import settings

cipher_suite = Fernet(settings.ENCRYPTION_KEY)

def encrypt_id(value: str) -> str:
    """Encrypts a string value."""
    if not value:
        return None
    return cipher_suite.encrypt(value.encode()).decode()

def decrypt_id(value: str) -> str:
    """Decrypts an encrypted string value."""
    if not value:
        return None
    return cipher_suite.decrypt(value.encode()).decode()
