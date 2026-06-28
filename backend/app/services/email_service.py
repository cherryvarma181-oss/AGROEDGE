import httpx
from app.config.settings import settings
from fastapi import HTTPException

class EmailService:
    @staticmethod
    async def send_email(to_email: str, subject: str, html_content: str):
        if not settings.BREVO_API_KEY:
            print(f"DEBUG: Brevo API Key not configured. Skipping email to {to_email}")
            return

        # Explicitly check if it starts with xkeysib
        print(f"DEBUG: Sending email to {to_email} via Brevo API v3...")

        url = "https://api.brevo.com/v3/smtp/email"
        headers = {
            "accept": "application/json",
            "api-key": settings.BREVO_API_KEY,
            "content-type": "application/json",
        }
        payload = {
            "sender": {"name": settings.SENDER_NAME, "email": settings.SENDER_EMAIL},
            "to": [{"email": to_email}],
            "subject": subject,
            "htmlContent": html_content,
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(url, headers=headers, json=payload)
            if response.status_code >= 400:
                print(f"ERROR: Failed to send email via Brevo: {response.text}")
                raise HTTPException(status_code=500, detail="Failed to send verification email")
            
            print(f"DEBUG: Email sent successfully to {to_email}. MessageID: {response.json().get('messageId')}")
            return response.json()

    @staticmethod
    async def send_otp_email(to_email: str, otp: str):
        subject = f"Your Verification Code: {otp}"
        html_content = f"""
        <html>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                    <h2 style="color: #4ade80; text-align: center;">Crop Management Verification</h2>
                    <p>Hello,</p>
                    <p>Your verification code is:</p>
                    <div style="background: #f4f4f4; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; border-radius: 5px; margin: 20px 0;">
                        {otp}
                    </div>
                    <p>This code will expire in 5 minutes. If you did not request this code, please ignore this email.</p>
                    <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
                    <p style="font-size: 12px; color: #888; text-align: center;">
                        &copy; 2026 Crop Management. All rights reserved.
                    </p>
                </div>
            </body>
        </html>
        """
        return await EmailService.send_email(to_email, subject, html_content)

email_service = EmailService()
