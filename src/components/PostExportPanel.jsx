import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
    Loader2,
    Wand2,
    Download,
    FileDown,
    Image as ImageIcon,
    FileJson,
    Calendar,
    User,
    Clock,
    Tag,
    FolderOpen,
    Sparkles,
    Check,
    RefreshCw,
    FileText,
    ChevronDown,
    ChevronUp,
} from 'lucide-react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import ReactMarkdown from 'react-markdown';
import { downloadAsDocx } from '@/lib/docxConverter';
import logger from '@/lib/logger';

export function PostExportPanel({
    project,
    onGeneratePostMeta,
    isGeneratingPostMeta,
    onUpdatePostMeta,
    isUpdatingPostMeta,
    onExportZip,
    isExportingZip,
}) {
    const [editedMeta, setEditedMeta] = useState({
        title: '',
        slug: '',
        description: '',
        keywords: '',
        category: '',
        date: '',
        author: '',
    });
    const [hasChanges, setHasChanges] = useState(false);
    const [showArticlePreview, setShowArticlePreview] = useState(false);
    const [isDownloadingDocx, setIsDownloadingDocx] = useState(false);

    // Sync local state with project postMeta
    useEffect(() => {
        if (project?.postMeta) {
            setEditedMeta({
                title: project.postMeta.title || '',
                slug: project.postMeta.slug || '',
                description: project.postMeta.description || '',
                keywords: project.postMeta.keywords?.join(', ') || '',
                category: project.postMeta.category || '',
                date: project.postMeta.date || new Date().toISOString().split('T')[0],
                author: project.postMeta.author || 'Alex Radulovic',
            });
            setHasChanges(false);
        }
    }, [project?.postMeta]);

    const handleFieldChange = (field, value) => {
        setEditedMeta((prev) => ({ ...prev, [field]: value }));
        setHasChanges(true);
    };

    const handleSaveChanges = async () => {
        const updates = {
            ...editedMeta,
            keywords: editedMeta.keywords
                .split(',')
                .map((k) => k.trim())
                .filter(Boolean),
        };
        await onUpdatePostMeta(updates);
        setHasChanges(false);
    };

    const postMeta = project?.postMeta;
    
    // Hero is now slot 0 in imageSlots
    const heroSlot = project?.imageSlots?.find((s) => s.isHero || s.slotIndex === 0);
    const heroGeneration = heroSlot?.generations?.find((g) => g.isSelected);
    const hasHero = !!heroGeneration;
    
    // Content images are slots 1+
    const contentSlots = project?.imageSlots?.filter((s) => !s.isHero && s.slotIndex > 0) || [];
    const hasContentImages = contentSlots.some((slot) =>
        slot.generations?.some((g) => g.isSelected)
    );
    const selectedContentCount = contentSlots.filter((slot) => 
        slot.generations?.some((g) => g.isSelected)
    ).length;

    // Illustrated article
    const illustratedArticle = project?.illustratedArticle;
    const hasIllustratedArticle = !!illustratedArticle;

    const canExport = postMeta && hasHero && hasContentImages && hasIllustratedArticle;

    const handleDownloadDocx = async () => {
        setIsDownloadingDocx(true);
        try {
            const slug = postMeta?.slug || 'article';
            await downloadAsDocx(illustratedArticle, `${slug}.docx`);
        } catch (error) {
            logger.error('Failed to download DOCX:', error);
        } finally {
            setIsDownloadingDocx(false);
        }
    };

    return (
        <div data-help="post-export" className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">Export as Blog Post</h2>
                    <p className="text-muted-foreground">
                        Generate metadata, hero image, and export as a ZIP package
                    </p>
                </div>
            </div>

            {/* Step 1: Generate Metadata */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                                    postMeta
                                        ? 'bg-green-500/20 text-green-600'
                                        : 'bg-primary text-primary-foreground'
                                }`}
                            >
                                {postMeta ? <Check className="h-4 w-4" /> : '1'}
                            </div>
                            <div>
                                <CardTitle className="text-lg">Post Metadata</CardTitle>
                                <CardDescription>
                                    AI-generated title, description, keywords, and category
                                </CardDescription>
                            </div>
                        </div>
                        <Button
                            onClick={onGeneratePostMeta}
                            disabled={isGeneratingPostMeta}
                            variant={postMeta ? 'outline' : 'default'}
                        >
                            {isGeneratingPostMeta ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Generating...
                                </>
                            ) : postMeta ? (
                                <>
                                    <RefreshCw className="h-4 w-4 mr-2" />
                                    Regenerate
                                </>
                            ) : (
                                <>
                                    <Wand2 className="h-4 w-4 mr-2" />
                                    Generate Metadata
                                </>
                            )}
                        </Button>
                    </div>
                </CardHeader>

                {postMeta && (
                    <CardContent className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2">
                            {/* Title */}
                            <div className="space-y-2">
                                <Label htmlFor="title">Title</Label>
                                <Input
                                    id="title"
                                    value={editedMeta.title}
                                    onChange={(e) => handleFieldChange('title', e.target.value)}
                                    placeholder="Post title"
                                />
                            </div>

                            {/* Slug */}
                            <div className="space-y-2">
                                <Label htmlFor="slug">Slug (URL)</Label>
                                <Input
                                    id="slug"
                                    value={editedMeta.slug}
                                    onChange={(e) => handleFieldChange('slug', e.target.value)}
                                    placeholder="post-url-slug"
                                />
                            </div>

                            {/* Category */}
                            <div className="space-y-2">
                                <Label htmlFor="category">
                                    <Tag className="h-3 w-3 inline mr-1" />
                                    Category
                                </Label>
                                <Input
                                    id="category"
                                    value={editedMeta.category}
                                    onChange={(e) => handleFieldChange('category', e.target.value)}
                                    placeholder="Technology, Business, Guide..."
                                />
                            </div>

                            {/* Date */}
                            <div className="space-y-2">
                                <Label htmlFor="date">
                                    <Calendar className="h-3 w-3 inline mr-1" />
                                    Publication Date
                                </Label>
                                <Input
                                    id="date"
                                    type="date"
                                    value={editedMeta.date}
                                    onChange={(e) => handleFieldChange('date', e.target.value)}
                                />
                            </div>

                            {/* Author */}
                            <div className="space-y-2">
                                <Label htmlFor="author">
                                    <User className="h-3 w-3 inline mr-1" />
                                    Author
                                </Label>
                                <Input
                                    id="author"
                                    value={editedMeta.author}
                                    onChange={(e) => handleFieldChange('author', e.target.value)}
                                    placeholder="Author name"
                                />
                            </div>

                            {/* Read Time (display only) */}
                            <div className="space-y-2">
                                <Label>
                                    <Clock className="h-3 w-3 inline mr-1" />
                                    Read Time
                                </Label>
                                <div className="h-10 px-3 py-2 rounded-md border bg-muted/50 flex items-center">
                                    {postMeta.readTime}
                                </div>
                            </div>
                        </div>

                        {/* Description */}
                        <div className="space-y-2">
                            <Label htmlFor="description">Description (Meta)</Label>
                            <Textarea
                                id="description"
                                value={editedMeta.description}
                                onChange={(e) => handleFieldChange('description', e.target.value)}
                                placeholder="A compelling meta description..."
                                className="min-h-[80px]"
                            />
                            <p className="text-xs text-muted-foreground">
                                {editedMeta.description?.length || 0}/160 characters
                            </p>
                        </div>

                        {/* Keywords */}
                        <div className="space-y-2">
                            <Label htmlFor="keywords">Keywords (comma-separated)</Label>
                            <Input
                                id="keywords"
                                value={editedMeta.keywords}
                                onChange={(e) => handleFieldChange('keywords', e.target.value)}
                                placeholder="keyword1, keyword2, keyword3"
                            />
                            <div className="flex flex-wrap gap-1 mt-2">
                                {editedMeta.keywords
                                    ?.split(',')
                                    .map((k) => k.trim())
                                    .filter(Boolean)
                                    .map((keyword, i) => (
                                        <Badge key={i} variant="secondary" className="text-xs">
                                            {keyword}
                                        </Badge>
                                    ))}
                            </div>
                        </div>

                        {/* Save Changes Button */}
                        {hasChanges && (
                            <div className="flex justify-end pt-2">
                                <Button
                                    onClick={handleSaveChanges}
                                    disabled={isUpdatingPostMeta}
                                    size="sm"
                                >
                                    {isUpdatingPostMeta ? (
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    ) : (
                                        <Check className="h-4 w-4 mr-2" />
                                    )}
                                    Save Changes
                                </Button>
                            </div>
                        )}

                        {/* Embedding indicator */}
                        {postMeta.embedding?.length > 0 && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2">
                                <Sparkles className="h-3 w-3" />
                                Embedding generated ({postMeta.embedding.length} dimensions)
                            </div>
                        )}
                    </CardContent>
                )}
            </Card>

            {/* Step 2: Hero Image (Now part of image slots) */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                                    hasHero
                                        ? 'bg-green-500/20 text-green-600'
                                        : 'bg-muted text-muted-foreground'
                                }`}
                            >
                                {hasHero ? <Check className="h-4 w-4" /> : '2'}
                            </div>
                            <div>
                                <CardTitle className="text-lg">Hero Image</CardTitle>
                                <CardDescription>
                                    {hasHero 
                                        ? 'Generated with your content images using the same style'
                                        : 'Will be generated when you generate all images in Step 3'}
                                </CardDescription>
                            </div>
                        </div>
                    </div>
                </CardHeader>

                <CardContent>
                    {hasHero && heroGeneration ? (
                        <>
                            <div className="relative aspect-video rounded-lg overflow-hidden border bg-muted">
                                <img
                                    src={heroGeneration.imageUrl}
                                    alt="Hero"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <p className="text-xs text-muted-foreground mt-2">
                                Prompt: {heroSlot?.basePrompt?.substring(0, 100)}...
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                To regenerate or edit, go back to Step 3 and modify the Hero image slot.
                            </p>
                        </>
                    ) : (
                        <div className="aspect-video rounded-lg border border-dashed bg-muted/50 flex items-center justify-center">
                            <div className="text-center text-muted-foreground">
                                <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-50" />
                                <p className="text-sm">Hero image will be generated with content images</p>
                                <p className="text-xs">Go back to Step 3 and click "Generate All Images"</p>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Step 3: Illustrated Article Preview */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                                    hasIllustratedArticle
                                        ? 'bg-green-500/20 text-green-600'
                                        : 'bg-muted text-muted-foreground'
                                }`}
                            >
                                {hasIllustratedArticle ? <Check className="h-4 w-4" /> : '3'}
                            </div>
                            <div>
                                <CardTitle className="text-lg">Illustrated Article</CardTitle>
                                <CardDescription>
                                    {hasIllustratedArticle 
                                        ? 'Article with AI-placed image references'
                                        : 'Generated when you create metadata'}
                                </CardDescription>
                            </div>
                        </div>
                    </div>
                </CardHeader>

                <CardContent>
                    {hasIllustratedArticle ? (
                        <Collapsible open={showArticlePreview} onOpenChange={setShowArticlePreview}>
                            <CollapsibleTrigger asChild>
                                <Button variant="outline" className="w-full justify-between">
                                    <span className="flex items-center gap-2">
                                        <FileText className="h-4 w-4" />
                                        Preview Illustrated Article
                                    </span>
                                    {showArticlePreview ? (
                                        <ChevronUp className="h-4 w-4" />
                                    ) : (
                                        <ChevronDown className="h-4 w-4" />
                                    )}
                                </Button>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                                <ScrollArea className="h-[400px] mt-4 rounded-lg border bg-muted/30 p-4">
                                    <div className="prose prose-sm dark:prose-invert max-w-none">
                                        <ReactMarkdown>
                                            {illustratedArticle}
                                        </ReactMarkdown>
                                    </div>
                                </ScrollArea>
                                <p className="text-xs text-muted-foreground mt-2">
                                    Note: Image references shown as markdown. Actual images will be included in the ZIP.
                                </p>
                            </CollapsibleContent>
                        </Collapsible>
                    ) : (
                        <div className="p-6 rounded-lg border border-dashed bg-muted/50 flex items-center justify-center">
                            <div className="text-center text-muted-foreground">
                                <FileText className="h-10 w-10 mx-auto mb-2 opacity-50" />
                                <p className="text-sm">Illustrated article will be generated with metadata</p>
                                <p className="text-xs">Click "Generate Metadata" above to create it</p>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Step 4: Export */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                                    canExport
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-muted text-muted-foreground'
                                }`}
                            >
                                4
                            </div>
                            <div>
                                <CardTitle className="text-lg">Export ZIP</CardTitle>
                                <CardDescription>
                                    Download your blog post package
                                </CardDescription>
                            </div>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="space-y-4">
                    {/* Export summary */}
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                        <div
                            className={`flex items-center gap-2 p-3 rounded-lg border ${
                                postMeta ? 'border-green-500/50 bg-green-500/10' : 'border-dashed'
                            }`}
                        >
                            <FileJson
                                className={`h-5 w-5 ${
                                    postMeta ? 'text-green-600' : 'text-muted-foreground'
                                }`}
                            />
                            <div>
                                <p className="text-sm font-medium">post.json</p>
                                <p className="text-xs text-muted-foreground">
                                    {postMeta ? 'Ready' : 'Not generated'}
                                </p>
                            </div>
                        </div>

                        <div
                            className={`flex items-center gap-2 p-3 rounded-lg border ${
                                hasIllustratedArticle ? 'border-green-500/50 bg-green-500/10' : 'border-dashed'
                            }`}
                        >
                            <FileText
                                className={`h-5 w-5 ${
                                    hasIllustratedArticle ? 'text-green-600' : 'text-muted-foreground'
                                }`}
                            />
                            <div>
                                <p className="text-sm font-medium">Article</p>
                                <p className="text-xs text-muted-foreground">
                                    {hasIllustratedArticle ? 'With images' : 'Not generated'}
                                </p>
                            </div>
                        </div>

                        <div
                            className={`flex items-center gap-2 p-3 rounded-lg border ${
                                hasHero ? 'border-green-500/50 bg-green-500/10' : 'border-dashed'
                            }`}
                        >
                            <ImageIcon
                                className={`h-5 w-5 ${
                                    hasHero ? 'text-green-600' : 'text-muted-foreground'
                                }`}
                            />
                            <div>
                                <p className="text-sm font-medium">hero.png</p>
                                <p className="text-xs text-muted-foreground">
                                    {hasHero ? 'Ready' : 'Not generated'}
                                </p>
                            </div>
                        </div>

                        <div
                            className={`flex items-center gap-2 p-3 rounded-lg border ${
                                hasContentImages ? 'border-green-500/50 bg-green-500/10' : 'border-dashed'
                            }`}
                        >
                            <FolderOpen
                                className={`h-5 w-5 ${
                                    hasContentImages ? 'text-green-600' : 'text-muted-foreground'
                                }`}
                            />
                            <div>
                                <p className="text-sm font-medium">Content Images</p>
                                <p className="text-xs text-muted-foreground">
                                    {hasContentImages
                                        ? `${selectedContentCount} image(s)`
                                        : 'Generate images first'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <Separator />

                    {/* Export buttons */}
                    <div className="flex justify-center gap-3">
                        <Button
                            size="lg"
                            onClick={onExportZip}
                            disabled={!canExport || isExportingZip}
                            className="min-w-[200px]"
                        >
                            {isExportingZip ? (
                                <>
                                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                                    Exporting...
                                </>
                            ) : (
                                <>
                                    <Download className="h-5 w-5 mr-2" />
                                    Download ZIP
                                </>
                            )}
                        </Button>
                        <Button
                            size="lg"
                            variant="outline"
                            onClick={handleDownloadDocx}
                            disabled={!hasIllustratedArticle || isDownloadingDocx}
                            className="min-w-[200px]"
                        >
                            {isDownloadingDocx ? (
                                <>
                                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                                    Generating...
                                </>
                            ) : (
                                <>
                                    <FileDown className="h-5 w-5 mr-2" />
                                    Download DOCX
                                </>
                            )}
                        </Button>
                    </div>

                    {!canExport && (
                        <p className="text-center text-sm text-muted-foreground">
                            Complete all steps above to enable export
                        </p>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
