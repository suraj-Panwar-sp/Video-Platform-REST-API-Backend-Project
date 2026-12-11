import { Router } from 'express';
import { publishVideo,getVideoById, updateVideo,deleteVideo } from '../controller/video.controller.js';
import verifyJwt from "../middleware/auth.middleware.js";
import upload from "../middleware/multer.js"

const router = Router();

router.route("/publish").post(verifyJwt, upload.fields([
    {
        name: "videoFile",
        maxCount: 1
    },
    {
        name: "thumbnail",
        maxCount: 1
    }
]), publishVideo);
router.route("/get-video/:videoId").get(verifyJwt,getVideoById);
router.route("/update-video/:videoId").patch(verifyJwt,upload.single("thumbnail"),updateVideo)
router.route("/delete-video/:videoId").delete(verifyJwt,deleteVideo)

export default router