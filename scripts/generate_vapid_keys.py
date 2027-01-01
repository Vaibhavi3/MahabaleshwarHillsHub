"""
One-off: generate a VAPID keypair for Web Push and print it ready to paste
into Render's environment variables.

VAPID identifies this backend to the browser's push service (Chrome's,
Firefox's, etc.) - it's generated locally, never shared with or issued by
a third party (unlike e.g. a Firebase API key), so this script needs no
credentials and can be run anywhere pywebpush is installed:

    cd backend && pip install -r requirements.txt
    python ../scripts/generate_vapid_keys.py

Then, on Render, add the three printed values as environment variables on
the mahabaleshwar-hills-hub-api service (Settings -> Environment) and
trigger a redeploy. Until VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY are both set,
push notifications stay silently off (the "Enable push notifications"
control never appears) - nothing else about the site changes.

Run this exactly once per deployment; re-running it invalidates every
browser's existing push subscription (they'd need to re-enable).
"""
import base64

from py_vapid import Vapid


def main():
    vapid = Vapid()
    vapid.generate_keys()

    private_raw = vapid.private_key.private_numbers().private_value.to_bytes(32, "big")
    private_key = base64.urlsafe_b64encode(private_raw).decode("utf-8").rstrip("=")

    public_raw = vapid.public_key.public_bytes(
        encoding=__import__("cryptography.hazmat.primitives.serialization", fromlist=["Encoding"]).Encoding.X962,
        format=__import__("cryptography.hazmat.primitives.serialization", fromlist=["PublicFormat"]).PublicFormat.UncompressedPoint,
    )
    public_key = base64.urlsafe_b64encode(public_raw).decode("utf-8").rstrip("=")

    print("Add these as environment variables on the backend (Render):\n")
    print(f"VAPID_PUBLIC_KEY={public_key}")
    print(f"VAPID_PRIVATE_KEY={private_key}")
    print("VAPID_CLAIM_EMAIL=mailto:support@mahabaleshwarhillshub.com  # or the store's real support address")


if __name__ == "__main__":
    main()
