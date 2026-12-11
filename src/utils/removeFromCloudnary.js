

const getPublicId = (fileUrl) => {
    const url = new URL(fileUrl);

    const parts = url.pathname.split("/");
    const uploadIndex = parts.indexOf("upload");

    if (uploadIndex === -1) {
        throw new Error("Invalid Cloudinary URL");
    }

    // Get everything after /upload/
    const publicIdParts = parts.slice(uploadIndex + 1);

    // Remove version (e.g. v1796275957)
    if (/^v\d+$/.test(publicIdParts[0])) {
        publicIdParts.shift();
    }

    // Remove file extension
    const lastIndex = publicIdParts.length - 1;
    publicIdParts[lastIndex] = publicIdParts[lastIndex].replace(/\.[^/.]+$/, "");

    return publicIdParts.join("/");
};

export default getPublicId;