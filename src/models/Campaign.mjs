import mongoose from 'mongoose';

// Schema for spending records (accountability)
const SpendingSchema = new mongoose.Schema({
  description: { type: String, required: true },
  amount: { type: Number, required: true },
  receiptUrl: { type: String, required: true }, // Cloudinary URL
  receiptPublicId: { type: String }, // Cloudinary public ID for deletion
  date: { type: Date, default: Date.now },
  category: { type: String }, // e.g., 'Equipment', 'Services', 'Materials', etc.
});

const CampaignSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  goal: { type: Number, required: true },
  amountRaised: { type: Number, default: 0 },
  contributors: [{ 
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    amount: { type: Number },
    date: { type: Date, default: Date.now }
  }],
  spendings: [SpendingSchema], // Accountability: track how funds are spent
  creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  creatorName: { type: String },
  dateCreated: { type: Date, default: Date.now },
  duration: { type: Number, default: 30 }, // Campaign duration in days
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  category: { type: String, required: true },
  imageKey: { type: String },
  rejectionReason: { type: String },
});

export default mongoose.model('Campaign', CampaignSchema);
