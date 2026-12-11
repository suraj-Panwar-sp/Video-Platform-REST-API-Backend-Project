import asyncHandler from '../utils/asynHandler.js';
import { Video } from '../modals/video.model.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import uploadOnCloudinary from '../utils/cloudnary.js';
import getPublicId from '../utils/removeFromCloudnary.js'
import cloudinary from 'cloudinary'


const getAllVideos = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query;

    const pageNumber = Math.abs(Number(page));
    const limitNumber = Math.min(Math.max(Math.abs(Number(limit)), 1), 10);

    const skip = (pageNumber - 1) * 10;
    
    if(sortBy !== "views" || sortBy !== "title" || sortBy !=="createdAt")
        throw new ApiError(401, "Invalid filter applied")
    
    const filter = {
        isPublished : true,
    }

    if(query){
        filter.$or = [
            {title : {$regex : query, $option : "i"}},
            {description : {$regex : query, $option : "i"}}
        ]
    }

    if(userId){
        filter.owner = userId
    }

    if(sortBy){
        sort[sortBy] = sortType === "asc" ? 1 : -1
    }
    else{
        sort.createdAt = -1;
    }

    const videos =await Video.find(filter)
    .sort(sort)
    .skip(skip)
    .limit(limitNumber)
    .populate("owner", "-password -refreshToken");

    if(!videos){
        throw new ApiError(401, "Failed to fetch videos");
    }

    const totalVideos = await Video.countDocuments(filter);

    res.status(200).json(
        new ApiResponse(
            200,
            {
                videos,
                ...(totalVideos >= 1 && { totalVideos }),
                currentPage: pageNumber,
                totalPages: Math.ceil(totalVideos / limitNumber),
                hasNextPage: pageNumber < Math.ceil(totalVideos / limitNumber),
                hasPreviousPage: pageNumber > 1
            },
            "Videos fetched successfully"
        ))

});

const publishVideo = asyncHandler(async (req, res) => {
    const { title, description } = req.body;
    if (!title || !description) {
        throw new ApiError(400, "Title and description are required");
    }

    const videoLocalPath = req.files?.videoFile[0]?.path;
    if (!videoLocalPath) {
        throw new ApiError(400, "Video file is required");
    }

    const thumbnailLocalPath = req.files?.thumbnail[0]?.path;
    if (!thumbnailLocalPath) {
        throw new ApiError(400, "Thumbnail file is required");
    }

    const videoFile = await uploadOnCloudinary(videoLocalPath);
    const thumbnail = await uploadOnCloudinary(thumbnailLocalPath);

    if (!videoFile || !thumbnail) {
        throw new ApiError(500, "Failed to upload video or thumbnail");
    }

    const video = await Video.create({
        videoFile: videoFile?.url,
        thumbnail: thumbnail?.url,
        title,
        description,
        owner: req.user._id
    });

    if (!video) {
        throw new ApiError(500, "Failed to publish video");
    }
    return res.status(201).json(new ApiResponse(201, video, "Video published successfully"));
})

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const video = await Video.findById(videoId)
    console.log(video.videoFile);

    if (!video)
        throw new ApiError(400, "error fetching the video")

    return res
        .status(201)
        .json(new ApiResponse(200, video, "video fetched"));

})

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description, thumbnailChanged } = req.body;

    const thumbnailLocalPath = req.file?.path;

    const updateFields = {};

    if (title) updateFields.title = title;
    if (description) updateFields.description = description;

    // User intends to change thumbnail
    if (thumbnailChanged === "true") {

        if (!thumbnailLocalPath) {
            throw new ApiError(400, "Thumbnail file is missing");
        }

        const thumbnail = await uploadOnCloudinary(thumbnailLocalPath);

        if (!thumbnail?.url) {
            throw new ApiError(400, "Error while uploading thumbnail");
        }

        updateFields.thumbnail = thumbnail.url;
    }

    if (Object.keys(updateFields).length === 0) {
        throw new ApiError(400, "Please provide details to update");
    }

    const video = await Video.findByIdAndUpdate(
        videoId,
        { $set: updateFields },
        { new: true, runValidators: true }
    );

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    return res.status(200).json(
        new ApiResponse(200, video, "Video details updated successfully")
    );
});

const deleteVideo = asyncHandler(async (req, res) => {

    const { videoId } = req.params;

    // Find video
    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    // Check ownership
    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to delete this video");
    }

    // Extract public IDs
    const videoPublicId = getPublicId(video.videoFile);
    const thumbnailPublicId = getPublicId(video.thumbnail);

    // Delete video from Cloudinary
    await cloudinary.uploader.destroy(videoPublicId, {
        resource_type: "video"
    });

    // Delete thumbnail from Cloudinary
    await cloudinary.uploader.destroy(thumbnailPublicId, {
        resource_type: "video"
    });

    // Delete MongoDB document
    await Video.findByIdAndDelete(videoId);

    return res.status(200).json(
        new ApiResponse(200, {}, "Video deleted successfully")
    );
});

const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params

 

    const video = await Video.findOneAndUpdate(
    {
        _id: videoId,
        owner: req.user._id
    },
    {
        $set: {
            isPublished: !isPublished
        }
    },
    {
        new: true
    }
);

if (!video) {
    throw new ApiError(404, "Video not found or you are not authorized");
}

    return res.status(201)
    .json(new ApiResponse(200, video , "Changed status successfully"))
})
export { publishVideo, getVideoById, updateVideo, deleteVideo, togglePublishStatus };