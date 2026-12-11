import { Router } from "express";
import { changePassword, getCurrentUser, logout, refreshAccessToken, registerUser, updateUserAvatar, userLogin, updateCoverImage,getUserChannelInfo,getWatchHistory,updateAccountInfo } from "../controller/user.controller.js";
import upload from "../middleware/multer.js"
import verifyJwt from "../middleware/auth.middleware.js";
const router = Router();

router.route("/register").post(
    upload.fields([
        {
            name: "avatar",
            maxCount: 1
        },
        {
            name: "coverImage",
            maxCount: 1
        }
    ]),
    registerUser
)

router.route("/login").post(userLogin);

router.route("/logout").post(verifyJwt, logout)
router.route("/refresh-token").post(refreshAccessToken)
router.route("/change-password").post(verifyJwt, changePassword)
router.route("/get-user").get(verifyJwt, getCurrentUser)
router.route("/change-avatar").patch(verifyJwt, upload.fields(
    [
        {
            name: "avatar",
            maxCount: 1,
        }
    ]
), updateUserAvatar)
router.route("/change-cover-image").patch(verifyJwt, upload.single("coverImage"), updateCoverImage)
router.route("/channel/:username").get(verifyJwt, getUserChannelInfo)
router.route("/watch-history").get(verifyJwt, getWatchHistory)
router.route("/update-account").patch(verifyJwt, updateAccountInfo)



export default router;