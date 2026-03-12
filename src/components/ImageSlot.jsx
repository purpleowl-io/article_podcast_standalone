import { useState } from 'react';
import { RefreshCw, History, ChevronDown, ChevronUp, ImageIcon, X, Edit3, Save, Loader2, Star, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { GenerationHistory } from './GenerationHistory';
import { cn } from '@/lib/utils';

export function ImageSlot({ slot, projectId, onRegenerate, onSelectGeneration, isRegenerating, isBulkGenerating, onUpdateSlot, isUpdatingSlot, onRegenerateScenePrompt, isRegeneratingScenePrompt }) {
  const [showHistory, setShowHistory] = useState(false);
  const [showFullPrompt, setShowFullPrompt] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [isEditingNarration, setIsEditingNarration] = useState(false);
  const [isEditingScene, setIsEditingScene] = useState(false);
  const [editedNarration, setEditedNarration] = useState('');
  const [editedScene, setEditedScene] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const currentImage = slot.generations[slot.currentGenerationIndex];
  const hasGenerations = slot.generations.length > 0;
  // Only show loading if: regenerating this specific slot, OR bulk generating and this slot has no image yet
  const isLoading = isRegenerating || (isBulkGenerating && !hasGenerations);
  const isHero = slot.isHero || slot.slotIndex === 0;

  const handleStartEditNarration = () => {
    setEditedNarration(slot.articleSegment);
    setIsEditingNarration(true);
  };

  const handleStartEditScene = () => {
    setEditedScene(slot.basePrompt);
    setIsEditingScene(true);
  };

  const handleSaveNarration = async () => {
    if (onUpdateSlot && editedNarration !== slot.articleSegment) {
      setIsSaving(true);
      try {
        await onUpdateSlot({ slotIndex: slot.slotIndex, updates: { articleSegment: editedNarration } });
      } finally {
        setIsSaving(false);
      }
    }
    setIsEditingNarration(false);
    setEditedNarration('');
  };

  const handleSaveScene = async () => {
    if (onUpdateSlot && editedScene !== slot.basePrompt) {
      setIsSaving(true);
      try {
        await onUpdateSlot({ slotIndex: slot.slotIndex, updates: { basePrompt: editedScene } });
      } finally {
        setIsSaving(false);
      }
    }
    setIsEditingScene(false);
    setEditedScene('');
  };

  return (
    <Card className={cn(
      'overflow-hidden transition-all duration-300 group',
      isLoading && 'ring-2 ring-primary/50'
    )}>
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isHero ? (
              <Badge className="bg-amber-500/20 text-amber-600 border-amber-500/30 hover:bg-amber-500/30">
                <Star className="h-3 w-3 mr-1 fill-current" />
                Hero
              </Badge>
            ) : (
              <Badge variant="outline" className="font-mono">
                {slot.slotIndex}
              </Badge>
            )}
            {slot.generations.length > 1 && (
              <Badge variant="secondary" className="text-xs">
                {slot.generations.length} versions
              </Badge>
            )}
          </div>
          {slot.mood && (
            <span className="text-xs text-muted-foreground italic">
              {slot.mood}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 px-4">
        {/* Image Display */}
        <div className={cn(
          'relative aspect-video bg-muted rounded-lg overflow-hidden',
          'ring-1 ring-border'
        )}>
          {isLoading ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted/80">
              <RefreshCw className="h-8 w-8 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">Generating...</span>
            </div>
          ) : currentImage ? (
            <img
              src={currentImage.imageUrl}
              alt={`Scene ${slot.slotIndex + 1}`}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] cursor-pointer"
              onClick={() => setShowLightbox(true)}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
              <ImageIcon className="h-10 w-10 text-muted-foreground/50" />
              <span className="text-sm text-muted-foreground">
                Not generated yet
              </span>
            </div>
          )}
        </div>

        {/* Transcript Segment */}
        <div className="p-3 bg-muted/30 rounded-lg border border-border/50">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-medium text-muted-foreground">Narration:</p>
            {isEditingNarration ? (
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => {
                    setIsEditingNarration(false);
                    setEditedNarration('');
                  }}
                  disabled={isSaving}
                >
                  <X className="h-3 w-3" />
                </Button>
                <Button
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={handleSaveNarration}
                  disabled={isSaving}
                >
                  {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={handleStartEditNarration}
              >
                <Edit3 className="h-3 w-3" />
              </Button>
            )}
          </div>
          {isEditingNarration ? (
            <Textarea
              value={editedNarration}
              onChange={(e) => setEditedNarration(e.target.value)}
              className="min-h-[80px] text-sm resize-y"
              placeholder="Enter narration text..."
            />
          ) : (
            <p className="text-sm leading-relaxed">{slot.articleSegment}</p>
          )}
        </div>

        {/* Prompt Preview */}
        <Collapsible open={showFullPrompt} onOpenChange={setShowFullPrompt}>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">Scene Description:</p>
              {isEditingScene ? (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => {
                      setIsEditingScene(false);
                      setEditedScene('');
                    }}
                    disabled={isSaving}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                  <Button
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={handleSaveScene}
                    disabled={isSaving}
                  >
                    {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={() => onRegenerateScenePrompt && onRegenerateScenePrompt(slot.slotIndex)}
                          disabled={isRegeneratingScenePrompt}
                        >
                          {isRegeneratingScenePrompt ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Wand2 className="h-3 w-3" />
                          )}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Regenerate with AI</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={handleStartEditScene}
                  >
                    <Edit3 className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>
            {isEditingScene ? (
              <Textarea
                value={editedScene}
                onChange={(e) => setEditedScene(e.target.value)}
                className="min-h-[80px] text-sm resize-y"
                placeholder="Enter scene description..."
              />
            ) : (
              <p className="text-sm text-foreground/80">{slot.basePrompt}</p>
            )}
          </div>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="mt-2 h-auto p-0 text-xs text-primary hover:text-primary/80">
              {showFullPrompt ? (
                <><ChevronUp className="h-3 w-3 mr-1" /> Hide full prompt</>
              ) : (
                <><ChevronDown className="h-3 w-3 mr-1" /> Show full prompt with style</>
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-2 p-3 bg-muted/50 rounded-lg border border-border/50">
              <p className="text-xs font-mono text-muted-foreground break-words leading-relaxed">
                {slot.fullPrompt}
              </p>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>

      <CardFooter className="flex justify-between gap-2 px-4 pb-4">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRegenerate(slot.slotIndex)}
                disabled={isLoading}
              >
                <RefreshCw className={cn(
                  'h-4 w-4 mr-2',
                  isLoading && 'animate-spin'
                )} />
                {hasGenerations ? 'Regenerate' : 'Generate'}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Generate a new version of this image</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {slot.generations.length > 1 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowHistory(!showHistory)}
          >
            <History className="h-4 w-4 mr-2" />
            History
          </Button>
        )}
      </CardFooter>

      {showHistory && slot.generations.length > 1 && (
        <GenerationHistory
          generations={slot.generations}
          currentIndex={slot.currentGenerationIndex}
          onSelect={(index) => onSelectGeneration(slot.slotIndex, index)}
        />
      )}

      {/* Lightbox Dialog */}
      <Dialog open={showLightbox} onOpenChange={setShowLightbox}>
        <DialogContent className="max-w-4xl w-full p-0 bg-black/95 border-none">
          <DialogTitle className="sr-only">Scene {slot.slotIndex + 1}</DialogTitle>
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 z-10 text-white hover:bg-white/20"
              onClick={() => setShowLightbox(false)}
            >
              <X className="h-5 w-5" />
            </Button>
            {currentImage && (
              <img
                src={currentImage.imageUrl}
                alt={`Scene ${slot.slotIndex + 1}`}
                className="w-full h-auto max-h-[85vh] object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}





