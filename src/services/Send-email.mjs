import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

// Initialize Resend with API key
const apiKey = process.env.RESEND_API_KEY;
if (!apiKey) {
  console.error("RESEND_API_KEY is not set in environment variables");
}

const resend = new Resend(apiKey);

export const sendResetCode = async (email, code) => {
  try {
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: 'Your Password Reset Code',
      html: `<p>Your password reset code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`
    });
    
    if (error) {
      console.error('Resend API error:', error);
      throw new Error(error.message || 'Failed to send email');
    }
    
    return { success: true, data };
  } catch (error) {
    console.error('Email send error:', error.message || error);
    throw error;
  }
};

export const sendSignupCode = async (email, code) => {
  try {
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: 'Your Signup Verification Code',
      html: `<p>Your signup verification code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`
    });
    
    if (error) {
      console.error('Resend API error:', error);
      throw new Error(error.message || 'Failed to send email');
    }
    
    return { success: true, data };
  } catch (error) {
    console.error('Email send error:', error.message || error);
    throw error;
  }
};