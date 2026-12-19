import { getUploadSignature } from "./instructor-lesson-file-api";
import { uploadFileToCloudinary } from "../utils/lesson-media";

export async function uploadCourseCover(
  courseId: string,
  file: File,
  token: string,
) {
  const signature = await getUploadSignature(
    { entityId: courseId, entityType: "course", resourceType: "image" },
    token,
  );
  const { secure_url } = await uploadFileToCloudinary(file, {
    ...signature,
    resourceType: "image",
  });
  if (!secure_url)
    throw new Error("Thumbnail upload failed. Please try again.");
  return secure_url;
}
