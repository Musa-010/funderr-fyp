import mongoose from 'mongoose';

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
