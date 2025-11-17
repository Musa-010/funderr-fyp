import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

// Initialize Resend with API key
const apiKey = process.env.RESEND_API_KEY;
if (!apiKey) {
  console.error("RESEND_API_KEY is not set in environment variables");
}

const resend = new Resend(apiKey);

// Verified sender address
const VERIFIED_FROM_EMAIL = "sp22-bcs-084@cuiatd.edu.pk";

export const sendResetCode = async (email, code) => {
  try {
    const response = await resend.emails.send({
      from: VERIFIED_FROM_EMAIL,
      to: email,
      subject: 'Verification Code',
      html: `<p>Your password reset code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`
    });
    
    if (response.error) {
      console.error('Resend API error:', response.error);
      throw new Error(response.error.message);
    }
    
    return { success: true };
  } catch (error) {
    console.error('Email send error:', error.message);
    throw error;
  }
};

export const sendSignupCode = async (email, code) => {
  try {
    const response = await resend.emails.send({
      from: VERIFIED_FROM_EMAIL,
      to: email,
      subject: 'Verification Code',
      html: `<p>Your signup verification code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`
    });
    
    if (response.error) {
      console.error('Resend API error:', response.error);
      throw new Error(response.error.message);
    }
    
    return { success: true };
  } catch (error) {
    console.error('Email send error:', error.message);
    throw error;
  }
};
