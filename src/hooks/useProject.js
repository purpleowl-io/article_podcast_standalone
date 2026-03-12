import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { projectsApi } from "@/lib/api";
import logger from "@/lib/logger";
import { useToast } from "@/components/ui/use-toast";

export function useProject(projectId) {
    const queryClient = useQueryClient();
    const { toast } = useToast();

    const projectQuery = useQuery({
        queryKey: ["project", projectId],
        queryFn: () => projectsApi.get(projectId),
        enabled: !!projectId,
    });

    const generateContentMutation = useMutation({
        mutationFn: ({ imageConfig }) =>
            projectsApi.generateContent(projectId, imageConfig),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", projectId], data);
            toast({
                title: "Content generated!",
                description: `Created content brief and ${data.imageSlots.length} image prompts.`,
            });
        },
        onError: (error) => {
            toast({
                title: "Generation failed",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const generateImagesMutation = useMutation({
        mutationFn: () =>
            projectsApi.generateImages(projectId, {
                onProgress: ({ completed, total, project }) => {
                    // Update cache with each completed image for live UI updates
                    queryClient.setQueryData(["project", projectId], project);
                    logger.log(`[Images] Progress: ${completed}/${total}`);
                },
            }),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", projectId], data);
            toast({ title: "All images generated!" });
        },
        onError: (error) => {
            toast({
                title: "Image generation failed",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const regenerateImageMutation = useMutation({
        mutationFn: ({ slotIndex, customPrompt }) =>
            projectsApi.regenerateImage(projectId, slotIndex, customPrompt),
        onSuccess: (data, { slotIndex }) => {
            // Update the specific slot in the cache
            queryClient.setQueryData(["project", projectId], (old) => {
                if (!old) return old;
                return {
                    ...old,
                    imageSlots: old.imageSlots.map((slot) =>
                        slot.slotIndex === slotIndex ? data.imageSlot : slot
                    ),
                };
            });
            toast({ title: `Image ${slotIndex + 1} regenerated` });
        },
        onError: (error) => {
            toast({
                title: "Regeneration failed",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const selectGenerationMutation = useMutation({
        mutationFn: ({ slotIndex, generationIndex }) =>
            projectsApi.selectGeneration(projectId, slotIndex, generationIndex),
        onSuccess: (data, { slotIndex }) => {
            queryClient.setQueryData(["project", projectId], (old) => {
                if (!old) return old;
                return {
                    ...old,
                    imageSlots: old.imageSlots.map((slot) =>
                        slot.slotIndex === slotIndex ? data.imageSlot : slot
                    ),
                };
            });
        },
    });

    const regenerateScenePromptMutation = useMutation({
        mutationFn: ({ slotIndex }) =>
            projectsApi.regenerateScenePrompt(projectId, slotIndex),
        onSuccess: (data, { slotIndex }) => {
            queryClient.setQueryData(["project", projectId], (old) => {
                if (!old) return old;
                return {
                    ...old,
                    imageSlots: old.imageSlots.map((slot) =>
                        slot.slotIndex === slotIndex ? data.imageSlot : slot
                    ),
                };
            });
            toast({ title: "Scene prompt regenerated!" });
        },
        onError: (error) => {
            toast({
                title: "Scene regeneration failed",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const regenerateContentBriefMutation = useMutation({
        mutationFn: () => projectsApi.regenerateContentBrief(projectId),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", projectId], data);
            toast({ title: "Content brief regenerated!" });
        },
        onError: (error) => {
            toast({
                title: "Content brief regeneration failed",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const selectContentBriefMutation = useMutation({
        mutationFn: (briefId) => projectsApi.selectContentBrief(projectId, briefId),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", projectId], data);
            toast({ title: "Content brief restored from history" });
        },
        onError: (error) => {
            toast({
                title: "Failed to restore content brief",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const updateContentBriefMutation = useMutation({
        mutationFn: (content) => projectsApi.updateContentBrief(projectId, content),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", projectId], data);
            toast({ title: "Content brief updated" });
        },
        onError: (error) => {
            toast({
                title: "Failed to update content brief",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const updateImageSlotMutation = useMutation({
        mutationFn: ({ slotIndex, updates }) =>
            projectsApi.updateImageSlot(projectId, slotIndex, updates),
        onSuccess: (data, { slotIndex }) => {
            queryClient.setQueryData(["project", projectId], (old) => {
                if (!old) return old;
                return {
                    ...old,
                    imageSlots: old.imageSlots.map((slot) =>
                        slot.slotIndex === slotIndex ? data.imageSlot : slot
                    ),
                };
            });
            toast({ title: "Image slot updated" });
        },
        onError: (error) => {
            toast({
                title: "Failed to update",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    // Post Export mutations
    const generatePostMetaMutation = useMutation({
        mutationFn: () => projectsApi.generatePostMeta(projectId),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", projectId], data);
            toast({
                title: "Post metadata generated!",
                description: `Category: ${data.postMeta?.category}`,
            });
        },
        onError: (error) => {
            toast({
                title: "Metadata generation failed",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const updatePostMetaMutation = useMutation({
        mutationFn: (updates) => projectsApi.updatePostMeta(projectId, updates),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", projectId], data);
            toast({ title: "Post metadata updated" });
        },
        onError: (error) => {
            toast({
                title: "Failed to update metadata",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    const exportZipMutation = useMutation({
        mutationFn: () => projectsApi.exportZip(projectId),
        onSuccess: (data) => {
            toast({
                title: "Export complete!",
                description: `Downloaded ${data.filename}`,
            });
        },
        onError: (error) => {
            toast({
                title: "Export failed",
                description: error.message,
                variant: "destructive",
            });
        },
    });

    return {
        project: projectQuery.data,
        isLoading: projectQuery.isLoading,
        error: projectQuery.error,
        refetch: projectQuery.refetch,

        generateContent: generateContentMutation.mutate,
        isGeneratingContent: generateContentMutation.isPending,

        generateImages: generateImagesMutation.mutate,
        isGeneratingImages: generateImagesMutation.isPending,

        regenerateImage: regenerateImageMutation.mutate,
        isRegenerating: regenerateImageMutation.isPending,
        regeneratingSlot: regenerateImageMutation.variables?.slotIndex,

        selectGeneration: selectGenerationMutation.mutate,

        regenerateScenePrompt: regenerateScenePromptMutation.mutate,
        isRegeneratingScenePrompt: regenerateScenePromptMutation.isPending,
        regeneratingSceneSlot: regenerateScenePromptMutation.variables?.slotIndex,

        regenerateContentBrief: regenerateContentBriefMutation.mutate,
        isRegeneratingContentBrief: regenerateContentBriefMutation.isPending,

        selectContentBrief: selectContentBriefMutation.mutate,

        updateContentBrief: updateContentBriefMutation.mutateAsync,
        isUpdatingContentBrief: updateContentBriefMutation.isPending,

        updateImageSlot: updateImageSlotMutation.mutateAsync,
        isUpdatingImageSlot: updateImageSlotMutation.isPending,

        // Post Export
        generatePostMeta: generatePostMetaMutation.mutate,
        isGeneratingPostMeta: generatePostMetaMutation.isPending,

        updatePostMeta: updatePostMetaMutation.mutateAsync,
        isUpdatingPostMeta: updatePostMetaMutation.isPending,

        exportZip: exportZipMutation.mutate,
        isExportingZip: exportZipMutation.isPending,
    };
}

export function useProjects() {
    return useQuery({
        queryKey: ["projects"],
        queryFn: projectsApi.list,
    });
}

export function useCreateProject() {
    const queryClient = useQueryClient();
    const { toast } = useToast();

    return useMutation({
        mutationFn: projectsApi.create,
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ["projects"] });
            toast({ title: "Project created!", description: data.name });
        },
        onError: (error) => {
            toast({
                title: "Failed to create project",
                description: error.message,
                variant: "destructive",
            });
        },
    });
}

export function useDeleteProject() {
    const queryClient = useQueryClient();
    const { toast } = useToast();

    return useMutation({
        mutationFn: projectsApi.delete,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["projects"] });
            toast({ title: "Project deleted" });
        },
    });
}

export function useUpdateProject() {
    const queryClient = useQueryClient();
    const { toast } = useToast();

    return useMutation({
        mutationFn: ({ id, updates }) => projectsApi.update(id, updates),
        onSuccess: (data) => {
            queryClient.setQueryData(["project", data._id], data);
            queryClient.invalidateQueries({ queryKey: ["projects"] });
            toast({ title: "Article updated" });
        },
        onError: (error) => {
            toast({
                title: "Failed to update",
                description: error.message,
                variant: "destructive",
            });
        },
    });
}
