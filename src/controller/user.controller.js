import { User } from "../modals/user.model.js";
import asyncHandler from "../utils/asynHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import uploadOnCloudinary from "../utils/cloudnary.js"
import jwt from "jsonwebtoken";

const generate_AccesToken_And_RefreshToken = async (userId) => {
    try {
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken;
        await user.save({ validateBeforeSave: false });

        return { refreshToken, accessToken };
    }
    catch (error) {
        throw new ApiError(500, error)
    }
}

const registerUser = asyncHandler(async (req, res) => {
    const { fullName, email, password, username } = req.body;

    if (
        [fullName, email, password, username].some((feild) => feild?.trim() === "" && feild !== undefined)
    )
        throw new ApiError(400, "All feild are required");

    const existedUser = await User.findOne({
        $or: [{ username }, { email }]
    })

    if (existedUser)
        throw new ApiError(400, "User with username of email already exist");

    const avatarLocalPath = req.files?.avatar[0]?.path;
    const coverImageLocalPath = req.files?.coverImage[0]?.path;

    if (!avatarLocalPath)
        throw new ApiError(400, "Avatar image needed");

    const avatar = await uploadOnCloudinary(avatarLocalPath);
    const coverImage = await uploadOnCloudinary(coverImageLocalPath);

    if (!avatar) {
        throw new ApiError(400, "Avatar image upload failed");
    }
    const user = await User.create({
        fullName,
        password,
        email,
        username: username.toLowerCase(),
        coverImage: coverImage?.url || "",
        avatar: avatar.url,

    })

    const createUser = await User.findById(user._id).select("-password -refreshToken");

    if (!createUser)
        throw new ApiError(401, "There was an error registering the user");

    return res.status(200).json(
        new ApiResponse(200, createUser, "user created successfully")
    )

})

const userLogin = asyncHandler(async (req, res, next) => {

    const { username, email, password } = req.body;

    if (!username && !email)
        throw new ApiError(400, "Username or Email is required");

    const user = await User.findOne({
        $or: [{ username }, { email }]
    })

    if (!user)
        throw new ApiError(400, "User doesn't exist");

    const checkPasswordCorrect = await user.isPasswordCorrect(password);

    if (!checkPasswordCorrect)
        throw new ApiError(400, "password is incorrect")

    const { accessToken, refreshToken } = await generate_AccesToken_And_RefreshToken(user._id);

    const loggedInUser = await User.findById(user._id).select("-password -refreshToken");

    const options = {
        httpOnly: true,
        secure: true
    }

    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(200, {
                user: loggedInUser, accessToken, refreshToken
            },
                "user logged in")
        )
})

const logout = asyncHandler(async (req, res) => {

    await User.findByIdAndUpdate(
        req.user._id,
        {
            $unset: {
                refreshToken: 1
            },
        },
        {
            new: true,
        }
    )

    const options = {
        httpOnly: true,
        secure: true
    }

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(
            new ApiResponse(200, {}, "User logged out")
        )
})

const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken;

    if (!incomingRefreshToken)
        throw new ApiError(401, "Unauthorized request");

    let decodedToken;
    try {
        decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch (error) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    const user = await User.findById(decodedToken._id);
    if (!user || incomingRefreshToken !== user.refreshToken) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    const options = {
        httpOnly: true,
        secure: true
    };
    const { accessToken, refreshToken } = await generate_AccesToken_And_RefreshToken(user._id);

    return res
        .status(200)
        .cookie("refreshToken", refreshToken, options)
        .cookie("accessToken", accessToken, options)
        .json(
            new ApiResponse(200, { accessToken }, "Access token refreshed")
        );
})

const changePassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body

    const user = await User.findById(req.user?._id);

    const passwordIsCorrect = await user.isPasswordCorrect(oldPassword)

    if (!passwordIsCorrect)
        throw new ApiError(400, "Invalid password");

    user.password = newPassword;
    await user.save({ validateBeforeSave: false });

    res
        .status(200)
        .json(
            new ApiResponse(200, {}, "password changed!")
        )
})

const getCurrentUser = asyncHandler(async (req, res) => {
    res.status(200)
        .json(
            new ApiResponse(200, { user: req?.user }, "user fetched successful")
        )

})

const updateUserAvatar = asyncHandler(async (req, res) => {
    const avatarLocalPath = req?.files?.avatar[0]?.path;

    if (!avatarLocalPath)
        throw new ApiError(400, "Error uploading the file")

    const user = req.user;

    const avatar = await uploadOnCloudinary(avatarLocalPath)

    if (!avatar.url)
        throw new ApiError(400, "Error while uploading avatar")

    user.avatar = avatar.url;
    await user.save({ validateBeforeSave: false })

    return res
        .status(200)
        .json(
            new ApiResponse(200, { avatar: avatar.url }, "changed avatar image")
        )

})

const updateCoverImage = asyncHandler(async (req, res) => {
    const localPathCoverImage = req.file?.path;
    if (!localPathCoverImage)
        throw new ApiError(400, "Error uploading the cover Image");


    const coverImage = await uploadOnCloudinary(localPathCoverImage);

    const user = await User.findByIdAndUpdate(
        req?.user._id, {
        $set: {
            coverImage: coverImage.url
        }
    },
        { new: true }
    ).select("-password")

    res
        .status(200)
        .json(new ApiResponse(200, user, "update cover Image successful"));
})

const getUserChannelInfo = asyncHandler(async (req, res) => {
    const { username } = req?.params;

    if (!username)
        throw new ApiError(400, "username is missing")

    const channel = await User.aggregate([
        {
            $match: {
                username: username?.toLowerCase()

            },
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "channel",
                as: "subscribers"
            },
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "subscriber",
                as: "subscribedChannels"
            },
            $addFields: {
                subscribersCount: { $size: "$subscribers" },
                subscribedChannelsCount: { $size: "$subscribedChannels" },
                isSubscribed: {
                    $cond: {
                        if: { $in: [req?.user?._id, "$subscribers.subscriber"] },
                        then: true,
                        else: false
                    }
                }
            },
            $project: {
                password: 1,
                subscribers: 1,
                subscribedChannels: 1,
                email: 1,
                fullName: 1,
                username: 1,
                coverImage: 1,
                avatar: 1,
            }
        },

    ])
    if (!channel || channel.length === 0)
        throw new ApiError(404, "Channel not found")

    res
        .status(200)
        .json(new ApiResponse(200, channel[0], "Channel info fetched successfully"));
})

const getWatchHistory = asyncHandler(async (req, res) => {
    const watchHistory = await User.aggregate([
        {
            $match: {
                _id: new ObjectId(req?.user?._id)
            },
            $lookup: {
                from: "videos",
                localField: "watchHistory",
                foreignField: "_id",
                as: "watchHistory",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [
                                {
                                    $project: {
                                        fullName: 1,
                                        username: 1,
                                        avatar: 1,
                                    }
                                }
                            ]
                        },
                        $addFields: {
                            owner: {
                                first: "$owner",
                            }
                        }
                    }
                ]
            }
        }
    ])

    res
        .status(200)
        .json(new ApiResponse(200, watchHistory[0]?.watchHistory || [], "Watch history fetched successfully"))
})

const updateAccountInfo = asyncHandler(async (req, res) => {
    const { fullName, email } = req.body;

    const updateFields = {};
    if (fullName) updateFields.fullName = fullName;
    if (email) updateFields.email = email;

    const user =await User.findByIdAndUpdate(req.user._id, {
        $set: updateFields
    }, { new: true }).select("-password");

    res
        .status(200)
        .json(new ApiResponse(200, user, "Account information updated successfully"))
})
export {
    registerUser,
    userLogin,
    logout,
    refreshAccessToken,
    changePassword,
    getCurrentUser,
    updateUserAvatar,
    updateCoverImage,
    getUserChannelInfo,
    getWatchHistory,
    updateAccountInfo
}