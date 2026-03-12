import { useState, useCallback } from 'react';
import { ImagePlus, Upload, X, Loader2, GripVertical } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';

const MAX_REF_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB per image

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function ReferenceImageUpload({ 
  projectId, 
  referenceImages = [], 
  onImagesChange, 
  disabled 
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const { toast } = useToast();

  const handleFileUpload = useCallback(async (files) => {
    if (!projectId) {
      toast({
        title: 'No project selected',
        description: 'Please create or select a project first',
        variant: 'destructive',
      });
      return;
    }

    const validFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    
    if (validFiles.length === 0) {
      toast({
        title: 'Invalid files',
        description: 'Please upload image files',
        variant: 'destructive',
      });
      return;
    }

    const oversized = validFiles.filter(f => f.size > MAX_REF_IMAGE_SIZE);
    if (oversized.length > 0) {
      toast({
        title: 'File too large',
        description: `Images must be under 5 MB. ${oversized.length} file(s) skipped.`,
        variant: 'destructive',
      });
    }

    const acceptedFiles = validFiles.filter(f => f.size <= MAX_REF_IMAGE_SIZE);
    if (acceptedFiles.length === 0) return;

    setIsUploading(true);
    const newImages = [];

    try {
      for (const file of acceptedFiles) {
        const dataUrl = await readFileAsDataUrl(file);
        const bytes = new Uint8Array(4);
        crypto.getRandomValues(bytes);
        const id = `ref_${Date.now()}_${Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')}`;

        newImages.push({
          id,
          imageUrl: dataUrl,
          thumbnailUrl: dataUrl,
          description: file.name,
          mimeType: file.type,
        });
      }

      onImagesChange([...referenceImages, ...newImages]);
      
      toast({
        title: 'Images added!',
        description: `Added ${newImages.length} reference image${newImages.length > 1 ? 's' : ''}`,
      });
    } catch (error) {
      toast({
        title: 'Upload failed',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  }, [projectId, referenceImages, onImagesChange, toast]);

  const handleDelete = useCallback((imageId) => {
    onImagesChange(referenceImages.filter(img => (img.id || img._id) !== imageId));
    toast({ title: 'Reference image removed' });
  }, [referenceImages, onImagesChange, toast]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) handleFileUpload(files);
  }, [handleFileUpload]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback((e) => {
    const files = e.target.files;
    if (files && files.length > 0) handleFileUpload(files);
    e.target.value = ''; // Reset input
  }, [handleFileUpload]);

  return (
    <Card data-help="reference-images" className="border-0 shadow-lg bg-gradient-to-br from-card to-muted/20">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/10">
            <ImagePlus className="h-5 w-5 text-primary" />
          </div>
          <CardTitle className="text-base font-display">Reference Images</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Upload images to guide the visual style
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Existing Reference Images */}
        {referenceImages.length > 0 && (
          <div className="space-y-2">
            <Label className="text-sm font-medium">
              Uploaded ({referenceImages.length})
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {referenceImages.map((image) => (
                <div
                  key={image.id || image._id}
                  className="relative group aspect-square rounded-lg overflow-hidden border bg-muted"
                >
                  <img
                    src={image.thumbnailUrl || image.imageUrl}
                    alt={image.description || 'Reference'}
                    className="w-full h-full object-cover cursor-pointer transition-transform group-hover:scale-105"
                    onClick={() => setLightboxImage(image)}
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(image.id || image._id);
                    }}
                    className={cn(
                      'absolute top-1 right-1 p-1 rounded-full',
                      'bg-black/60 text-white opacity-0 group-hover:opacity-100',
                      'transition-opacity hover:bg-red-500'
                    )}
                    disabled={disabled}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload Area */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={cn(
            'border-2 border-dashed rounded-lg p-6 text-center transition-all',
            'hover:border-primary/50 hover:bg-primary/5',
            isDragging && 'border-primary bg-primary/10 scale-[1.02]',
            disabled && 'opacity-50 pointer-events-none'
          )}
        >
          {isUploading ? (
            <div className="flex flex-col items-center gap-2 py-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">Uploading...</span>
            </div>
          ) : (
            <>
              <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground mb-1">
                Drag & drop images here
              </p>
              <p className="text-xs text-muted-foreground mb-3">
                or click to browse
              </p>
              <label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleInputChange}
                  disabled={disabled}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  asChild
                >
                  <span className="cursor-pointer">
                    <ImagePlus className="h-4 w-4 mr-2" />
                    Add Images
                  </span>
                </Button>
              </label>
            </>
          )}
        </div>

        {referenceImages.length === 0 && (
          <p className="text-xs text-muted-foreground text-center">
            Reference images help maintain visual consistency across generated images
          </p>
        )}
      </CardContent>

      {/* Lightbox Dialog */}
      <Dialog open={!!lightboxImage} onOpenChange={() => setLightboxImage(null)}>
        <DialogContent className="max-w-3xl w-full p-0 bg-black/95 border-none">
          <DialogTitle className="sr-only">Reference Image</DialogTitle>
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 z-10 text-white hover:bg-white/20"
              onClick={() => setLightboxImage(null)}
            >
              <X className="h-5 w-5" />
            </Button>
            {lightboxImage && (
              <img
                src={lightboxImage.imageUrl}
                alt={lightboxImage.description || 'Reference'}
                className="w-full h-auto max-h-[80vh] object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
