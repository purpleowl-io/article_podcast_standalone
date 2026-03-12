import { ImageSlot } from './ImageSlot';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Loader2, LayoutGrid, Sparkles } from 'lucide-react';

export function ImageGallery({
  imageSlots,
  projectId,
  onRegenerate,
  onSelectGeneration,
  onGenerateAll,
  isGenerating,
  regeneratingSlot,
  onUpdateSlot,
  isUpdatingSlot,
  onRegenerateScenePrompt,
  regeneratingSceneSlot,
}) {
  const generatedCount = imageSlots.filter(slot => slot.generations.length > 0).length;
  const hasImages = generatedCount > 0;
  const progress = (generatedCount / imageSlots.length) * 100;

  return (
    <div data-help="image-gallery" className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <LayoutGrid className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold font-display">
              Generated Images
            </h3>
            <p className="text-sm text-muted-foreground">
              {generatedCount} of {imageSlots.length} images generated
            </p>
          </div>
        </div>

        {!hasImages && (
          <Button
            onClick={onGenerateAll}
            disabled={isGenerating || regeneratingSlot !== null}
            size="lg"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate All Images
              </>
            )}
          </Button>
        )}
      </div>

      {isGenerating && (
        <div className="space-y-2 p-4 bg-muted/30 rounded-lg border border-border/50">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Generating images in parallel ({generatedCount}/{imageSlots.length})
            </span>
            <span className="font-medium">{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
          <p className="text-xs text-muted-foreground">
            Images appear as they complete. You can regenerate individual images later.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {imageSlots.map(slot => (
          <ImageSlot
            key={slot.slotIndex}
            slot={slot}
            projectId={projectId}
            onRegenerate={onRegenerate}
            onSelectGeneration={onSelectGeneration}
            isRegenerating={regeneratingSlot === slot.slotIndex}
            isBulkGenerating={isGenerating}
            onUpdateSlot={onUpdateSlot}
            isUpdatingSlot={isUpdatingSlot}
            onRegenerateScenePrompt={onRegenerateScenePrompt}
            isRegeneratingScenePrompt={regeneratingSceneSlot === slot.slotIndex}
          />
        ))}
      </div>
    </div>
  );
}





