import { isValidObjectId } from "mongoose"
import { Tweet } from "../models/tweet.model.js"
import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

const createTweet = asyncHandler(async (req, res) => {
    const { content } = req.body;
    if (!content)
        throw new ApiError(401, "Failed to add tweet")

    const tweet = await Tweet.create({
        content,
        owner: req.user._id
    })

    if (!tweet)
        throw new ApiError(401, "Failed to add tweet")

    res.status(201)
        .json(new ApiResponse(200, tweet, "Tweet added successfully"));
})

const getUserTweets = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    
    const tweets = await Tweet.find({ owner: userId });

    if(tweets.length === 0)
        res.status(201)
        .json(new ApiResponse(200, tweets, "No tweets by the user"));

    res.status(201)
        .json(new ApiResponse(200, tweets, "Tweet fetched successfully"));

})

const updateTweet = asyncHandler(async (req, res) => {
    const { tweetId } = req.params
    if (!isValidObjectId(tweetId))
    throw new ApiError(400, "Invalid tweet ID");

    const { content } = req.body

    if (!tweetId || !content)
        throw new ApiError(401, "Failed to update the tweet");

  const tweet = await Tweet.findOneAndUpdate(
    {
      _id: tweetId,
      owner: req.user._id, // Ensures the logged-in user is the owner
    },
    {
      $set: {
        content: content,
      },
    },
    {
      new: true,
    }
  );

        if(!tweet)
            throw new ApiError(401,"Failed to update the tweet")

        res.status(201)
        .json(new ApiResponse(200,tweet,"successfully update tweet"))
})

const deleteTweet = asyncHandler(async (req, res) => {
    const {tweetId} = req.params;

    if (!tweetId)
        throw new ApiError(401, "Failed to update the tweet");

    const tweet =await Tweet.findOneAndDelete(
        {
            _id : tweetId,
            owner : req.user._id
        }
    )

    if(!tweet)
        throw new ApiError(401,"Error deleting tweet")

    res.status(200)
    .json(new ApiResponse(200,{},"Tweet deleted successfully"));   
})

export {
    createTweet,
    getUserTweets,
    updateTweet,
    deleteTweet
}