export interface PendingPlanImage {
    id: string;
    file: File;
    previewUrl: string;
    caption: string;
    contentType?: string;
}

export interface PlanGalleryImage {
    id: string;
    caption: string;
    imageUrl: string;
    contentType?: string;
}
