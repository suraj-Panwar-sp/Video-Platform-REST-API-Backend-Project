import mongoose from "mongoose";

const LikeSchema = new mongoose.Schema({
    video: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Video",
        required: true
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    comment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Comment",
        required: true
    },
    tweet: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Tweet",
        required: true
    },

},
{
    timestamps: true,
})

export default mongoose.model("Like", LikeSchema);