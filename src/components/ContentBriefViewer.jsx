import { Copy, Check, Clock, FileText, Image, ChevronDown, ChevronUp, RefreshCw, History, Loader2, Edit3, Save, X, FileDown } from 'lucide-react';
import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@/components/ui/tooltip';
import ReactMarkdown from 'react-markdown';
import { downloadAsDocx } from '@/lib/docxConverter';
import logger from '@/lib/logger';

export function ContentBriefViewer({ 
  contentBrief, 
  contentBriefHistory,
  originalArticle, 
  imageSlots,
  projectId,
  onRegenerateContentBrief,
  isRegeneratingContentBrief,
  onSelectContentBrief,
  onUpdateContentBrief,
  isUpdatingContentBrief
}) {
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedArticle, setCopiedArticle] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [briefOpen, setBriefOpen] = useState(true);
  const [articleOpen, setArticleOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [placementOffset, setPlacementOffset] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState('');

  const handleCopyBrief = async () => {
    await navigator.clipboard.writeText(contentBrief.content);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2000);
  };

  const handleStartEditing = () => {
    setEditedContent(contentBrief.content);
    setIsEditing(true);
  };

  const handleCancelEditing = () => {
    setIsEditing(false);
    setEditedContent('');
  };

  const handleSaveBrief = async () => {
    if (onUpdateContentBrief && editedContent !== contentBrief.content) {
      await onUpdateContentBrief(editedContent);
    }
    setIsEditing(false);
    setEditedContent('');
  };

  const imageMap = useMemo(() => {
    const map = {};
    if (!imageSlots) return map;
    
    imageSlots
      .filter(slot => slot.generations?.length > 0)
      .forEach(slot => {
        const gen = slot.generations[slot.currentGenerationIndex];
        if (gen?.imageUrl) {
          map[`IMG_${slot.slotIndex}`] = {
            url: gen.imageUrl,
            caption: slot.visualFocus || slot.mood || `Scene ${slot.slotIndex + 1}`
          };
        }
      });
    return map;
  }, [imageSlots]);

  const illustratedArticle = useMemo(() => {
    if (!originalArticle || !imageSlots || imageSlots.length === 0) {
      return originalArticle || '';
    }

    const imagesWithUrls = imageSlots
      .filter(slot => slot.generations?.length > 0)
      .map(slot => ({
        slotIndex: slot.slotIndex,
        imageUrl: slot.generations[slot.currentGenerationIndex]?.imageUrl,
        caption: slot.visualFocus || slot.mood || `Scene ${slot.slotIndex + 1}`
      }))
      .filter(img => img.imageUrl);

    if (imagesWithUrls.length === 0) {
      return originalArticle;
    }

    const paragraphs = originalArticle.split(/\n\n+/);
    const totalParagraphs = paragraphs.length;
    const imagesCount = imagesWithUrls.length;

    const spacing = Math.max(1, Math.floor(totalParagraphs / (imagesCount + 1)));
    const positions = [];
    for (let i = 0; i < imagesCount; i++) {
      let pos = spacing * (i + 1) + placementOffset - 1;
      pos = Math.max(0, Math.min(pos % totalParagraphs, totalParagraphs - 1));
      positions.push(pos);
    }
    const uniquePositions = [...new Set(positions)].sort((a, b) => a - b);

    const result = [];
    let imageIndex = 0;

    paragraphs.forEach((paragraph, idx) => {
      result.push(paragraph);

      if (imageIndex < imagesCount && uniquePositions.includes(idx)) {
        const img = imagesWithUrls[imageIndex];
        result.push(`\n\n{{IMG_${img.slotIndex}|${img.caption}}}\n`);
        imageIndex++;
      }
    });

    while (imageIndex < imagesCount) {
      const img = imagesWithUrls[imageIndex];
      result.push(`\n\n{{IMG_${img.slotIndex}|${img.caption}}}\n`);
      imageIndex++;
    }

    return result.join('\n\n');
  }, [originalArticle, imageSlots, placementOffset]);

  const illustratedArticleForCopy = useMemo(() => {
    if (!originalArticle || !imageSlots || imageSlots.length === 0) {
      return originalArticle || '';
    }

    const imagesWithUrls = imageSlots
      .filter(slot => slot.generations?.length > 0)
      .map(slot => ({
        slotIndex: slot.slotIndex,
        imageUrl: slot.generations[slot.currentGenerationIndex]?.imageUrl,
        caption: slot.visualFocus || slot.mood || `Scene ${slot.slotIndex + 1}`
      }))
      .filter(img => img.imageUrl);

    if (imagesWithUrls.length === 0) {
      return originalArticle;
    }

    const paragraphs = originalArticle.split(/\n\n+/);
    const totalParagraphs = paragraphs.length;
    const imagesCount = imagesWithUrls.length;
    const spacing = Math.max(1, Math.floor(totalParagraphs / (imagesCount + 1)));
    const positions = [];
    for (let i = 0; i < imagesCount; i++) {
      let pos = spacing * (i + 1) + placementOffset - 1;
      pos = Math.max(0, Math.min(pos % totalParagraphs, totalParagraphs - 1));
      positions.push(pos);
    }
    const uniquePositions = [...new Set(positions)].sort((a, b) => a - b);

    const result = [];
    let imageIndex = 0;

    paragraphs.forEach((paragraph, idx) => {
      result.push(paragraph);
      if (imageIndex < imagesCount && uniquePositions.includes(idx)) {
        const img = imagesWithUrls[imageIndex];
        result.push(`\n\n![${img.caption}](${img.imageUrl})\n*${img.caption}*\n`);
        imageIndex++;
      }
    });

    while (imageIndex < imagesCount) {
      const img = imagesWithUrls[imageIndex];
      result.push(`\n\n![${img.caption}](${img.imageUrl})\n*${img.caption}*\n`);
      imageIndex++;
    }

    return result.join('\n\n');
  }, [originalArticle, imageSlots, placementOffset]);

  const handleRegeneratePlacement = () => {
    setPlacementOffset(prev => prev + 1);
  };

  const handleCopyArticle = async () => {
    await navigator.clipboard.writeText(illustratedArticleForCopy);
    setCopiedArticle(true);
    setTimeout(() => setCopiedArticle(false), 2000);
  };

  const handleDownloadDocx = async () => {
    setIsDownloading(true);
    try {
      await downloadAsDocx(illustratedArticleForCopy, 'illustrated-article.docx');
    } catch (error) {
      logger.error('Failed to download DOCX:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  const formatBrief = (text) => {
    if (!text) return null;

    return text.split('\n').map((line, idx) => {
      // Handle [SCENE: description] markers
      if (line.startsWith('[SCENE:')) {
        const sceneDesc = line.match(/\[SCENE:\s*(.+?)\]/)?.[1] || line;
        return (
          <div key={idx} className="my-4 p-3 bg-blue-50 dark:bg-blue-950/50 border-l-4 border-blue-500 rounded-r-lg">
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide">
              Scene
            </span>
            <p className="text-sm text-blue-800 dark:text-blue-200 mt-1">
              {sceneDesc}
            </p>
          </div>
        );
      }

      if (line.trim() === '') {
        return <div key={idx} className="h-2" />;
      }

      return (
        <p key={idx} className="my-2 text-foreground/90 leading-relaxed">
          {line}
        </p>
      );
    });
  };

  const hasImages = imageSlots?.some(slot => slot.generations?.length > 0);

  return (
    <div data-help="content-brief" className="space-y-4">
      {/* Content Brief */}
      <Card className="overflow-hidden border-0 shadow-lg">
        <Collapsible open={briefOpen} onOpenChange={setBriefOpen}>
          <CardHeader className="flex flex-row items-start justify-between gap-4 bg-gradient-to-r from-muted/50 to-transparent">
            <div className="flex-1 space-y-1">
              <CollapsibleTrigger asChild>
                <button className="flex items-center gap-2 hover:opacity-80 transition-opacity w-full text-left">
                  <FileText className="h-5 w-5 text-primary" />
                  <CardTitle className="font-display">Content Brief</CardTitle>
                  {briefOpen ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground ml-auto" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground ml-auto" />
                  )}
                </button>
              </CollapsibleTrigger>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                {contentBrief.estimatedDuration && (
                  <div className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{contentBrief.estimatedDuration}</span>
                  </div>
                )}
                {contentBrief.wordCount && (
                  <Badge variant="secondary" className="text-xs">
                    {contentBrief.wordCount} words
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isEditing ? (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelEditing}
                    disabled={isUpdatingContentBrief}
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSaveBrief}
                    disabled={isUpdatingContentBrief}
                  >
                    {isUpdatingContentBrief ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save
                  </Button>
                </>
              ) : (
                <>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleStartEditing}
                        >
                          <Edit3 className="h-4 w-4 mr-2" />
                          Edit
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Edit content brief</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>

                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={onRegenerateContentBrief}
                          disabled={isRegeneratingContentBrief}
                        >
                          <RefreshCw className={`h-4 w-4 mr-2 ${isRegeneratingContentBrief ? 'animate-spin' : ''}`} />
                          Regenerate
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Generate a new content brief variation</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>

                  {contentBriefHistory?.length > 0 && (
                    <Dialog open={showHistory} onOpenChange={setShowHistory}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm">
                          <History className="h-4 w-4 mr-2" />
                          History
                          <Badge variant="secondary" className="ml-2 text-xs">
                            {contentBriefHistory.length}
                          </Badge>
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[80vh]">
                        <DialogHeader>
                          <DialogTitle>Content Brief History</DialogTitle>
                          <DialogDescription>
                            Select a previous content brief version to restore
                          </DialogDescription>
                        </DialogHeader>
                        <ScrollArea className="h-[400px] pr-4">
                          <div className="space-y-3">
                            <div className="p-3 border rounded-lg bg-primary/5 border-primary/20">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <Badge>Current</Badge>
                                  <span className="text-sm text-muted-foreground">
                                    {contentBrief.wordCount} words
                                  </span>
                                </div>
                                <span className="text-xs text-muted-foreground">
                                  {contentBrief.generatedAt && new Date(contentBrief.generatedAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-sm line-clamp-3">{contentBrief.content?.substring(0, 200)}...</p>
                            </div>

                            {contentBriefHistory.map((item, idx) => (
                              <div 
                                key={item._id || idx} 
                                className="p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                                onClick={() => {
                                  onSelectContentBrief(item._id);
                                  setShowHistory(false);
                                }}
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-sm text-muted-foreground">
                                    {item.wordCount} words
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {item.generatedAt && new Date(item.generatedAt).toLocaleString()}
                                  </span>
                                </div>
                                <p className="text-sm line-clamp-3">{item.content?.substring(0, 200)}...</p>
                                <Button variant="ghost" size="sm" className="mt-2">
                                  Restore this version
                                </Button>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </DialogContent>
                    </Dialog>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyBrief}
                  >
                    {copiedBrief ? (
                      <>
                        <Check className="h-4 w-4 mr-2 text-green-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 mr-2" />
                        Copy
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </CardHeader>
          <CollapsibleContent>
            <Separator />
            <CardContent className="p-0">
              {isEditing ? (
                <div className="p-4">
                  <Textarea
                    value={editedContent}
                    onChange={(e) => setEditedContent(e.target.value)}
                    className="min-h-[400px] font-mono text-sm resize-y"
                    placeholder="Enter content brief..."
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Use [SCENE: description] for scene markers
                  </p>
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="p-6 prose-brief">
                    {formatBrief(contentBrief.content)}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* Illustrated Article */}
      {hasImages && (
        <Card className="overflow-hidden border-0 shadow-lg">
          <Collapsible open={articleOpen} onOpenChange={setArticleOpen}>
            <CardHeader className="flex flex-row items-start justify-between gap-4 bg-gradient-to-r from-primary/5 to-transparent">
              <div className="flex-1 space-y-1">
                <CollapsibleTrigger asChild>
                  <button className="flex items-center gap-2 hover:opacity-80 transition-opacity w-full text-left">
                    <Image className="h-5 w-5 text-primary" />
                    <CardTitle className="font-display">Illustrated Article</CardTitle>
                    <Badge variant="outline" className="ml-2 text-xs">
                      Markdown + Images
                    </Badge>
                    {articleOpen ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground ml-auto" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground ml-auto" />
                    )}
                  </button>
                </CollapsibleTrigger>
                <p className="text-sm text-muted-foreground">
                  Original article with generated images embedded
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRegeneratePlacement}
                      >
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Regenerate
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Shuffle image placement in article</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyArticle}
                >
                  {copiedArticle ? (
                    <>
                      <Check className="h-4 w-4 mr-2 text-green-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-2" />
                      Copy MD
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadDocx}
                  disabled={isDownloading}
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <FileDown className="h-4 w-4 mr-2" />
                      Download DOCX
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CollapsibleContent>
              <Separator />
              <CardContent className="p-0">
                <ScrollArea className="h-[500px]">
                  <div className="p-6 prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown
                      components={{
                        p: ({ children, ...props }) => {
                          const text = String(children);
                          const match = text.match(/\{\{(IMG_\d+)\|([^}]*)\}\}/);
                          if (match) {
                            const [, imageKey, caption] = match;
                            const imageData = imageMap[imageKey];
                            if (imageData) {
                              return (
                                <figure className="my-6">
                                  <img 
                                    src={imageData.url} 
                                    alt={caption}
                                    className="rounded-lg shadow-md w-full"
                                  />
                                  <figcaption className="text-center text-sm text-muted-foreground mt-2 italic">
                                    {caption}
                                  </figcaption>
                                </figure>
                              );
                            }
                          }
                          return <p {...props}>{children}</p>;
                        },
                        img: ({ src, alt }) => (
                          <figure className="my-6">
                            <img 
                              src={src} 
                              alt={alt} 
                              className="rounded-lg shadow-md w-full"
                            />
                            {alt && (
                              <figcaption className="text-center text-sm text-muted-foreground mt-2 italic">
                                {alt}
                              </figcaption>
                            )}
                          </figure>
                        )
                      }}
                    >
                      {illustratedArticle}
                    </ReactMarkdown>
                  </div>
                </ScrollArea>
              </CardContent>
            </CollapsibleContent>
          </Collapsible>
        </Card>
      )}
    </div>
  );
}
