import ssl
import socket
import json

hostname = 'ac-i6uncri-shard-00-00.ofuo0db.mongodb.net'
port = 27017

try:
    context = ssl.create_default_context()
    # Disable certificate verification just to get the cert info if the handshake fails due to cert issues
    # But wait, if the handshake fails, we won't get the cert unless we use a more lenient context
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    
    with socket.create_connection((hostname, port), timeout=10) as sock:
        with context.wrap_socket(sock, server_hostname=hostname) as ssock:
            cert = ssock.getpeercert(binary_form=True)
            # We can't easily parse binary cert in one go without cryptography, 
            # but let's see if we can at least get the version and handshake info
            print(f"SSL Version: {ssock.version()}")
            print("Successfully established SSL connection (without verification).")
            
    # Now try WITH verification
    print("\nAttempting with verification...")
    context_v = ssl.create_default_context()
    with socket.create_connection((hostname, port), timeout=10) as sock:
        with context_v.wrap_socket(sock, server_hostname=hostname) as ssock:
            print(f"Verified SSL Version: {ssock.version()}")
            print(f"Cert Info: {ssock.getpeercert()}")

except Exception as e:
    print(f"SSL Check Failed: {type(e).__name__}: {e}")
    import traceback
    traceback.print_exc()
