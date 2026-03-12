import { useState, useEffect } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { ArticleUpload } from '@/components/ArticleUpload';
import { ProjectList } from '@/components/ProjectList';
import { StyleSelector } from '@/components/StyleSelector';
import { ImageConfigPanel } from '@/components/ImageConfigPanel';
import { ColorPaletteSelector } from '@/components/ColorPaletteSelector';
import { ReferenceImageUpload } from '@/components/ReferenceImageUpload';
import { ContentBriefViewer } from '@/components/ContentBriefViewer';
import { ImageGallery } from '@/components/ImageGallery';
import { PostExportPanel } from '@/components/PostExportPanel';
import { ThemeToggle } from '@/components/ThemeToggle';
import { SettingsPanel, FirstRunSetup } from '@/components/SettingsPanel';
import { HelpTour } from '@/components/HelpTour';
import { getTourSteps } from '@/data/tourSteps';
import { useProject, useCreateProject, useUpdateProject } from '@/hooks/useProject';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowRight, Loader2, Wand2, ArrowLeft, Save, Edit3, Download, Check, X, Pencil, HelpCircle } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import ReactMarkdown from 'react-markdown';
import { getSettings } from '@/services/storageService';
import logger from '@/lib/logger';

function App() {
  const [projectId, setProjectId] = useState(null);
  const [forceStep, setForceStep] = useState(null); // Override automatic step detection
  const [imageConfig, setImageConfig] = useState({
    style: 'cartoon',
    aspectRatio: '16:9',
    resolution: 'high',
    imageModel: 'gemini-3.1-flash-image-preview',
    imageCount: 8,
    colorPalette: null,
    referenceImages: []
  });
  const [editedArticle, setEditedArticle] = useState('');
  const [isEditingArticle, setIsEditingArticle] = useState(false);
  const [isSavingArticle, setIsSavingArticle] = useState(false);
  const [showFirstRun, setShowFirstRun] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [isTourOpen, setIsTourOpen] = useState(false);

  // Check if API keys are configured on mount
  // Only Gemini is required, OpenAI is optional
  useEffect(() => {
    logger.log('[App] Checking settings on mount...');
    const settings = getSettings();
    logger.log('[App] geminiApiKey exists:', !!settings.geminiApiKey);
    if (!settings.geminiApiKey) {
      logger.log('[App] No Gemini key found, showing FirstRunSetup');
      setShowFirstRun(true);
    } else {
      logger.log('[App] Gemini key found, not showing setup');
    }
  }, []);

  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const {
    project,
    isLoading,
    generateContent,
    isGeneratingContent,
    generateImages,
    isGeneratingImages,
    regenerateImage,
    isRegenerating,
    regeneratingSlot,
    selectGeneration,
    regenerateScenePrompt,
    isRegeneratingScenePrompt,
    regeneratingSceneSlot,
    regenerateContentBrief,
    isRegeneratingContentBrief,
    selectContentBrief,
    updateContentBrief,
    isUpdatingContentBrief,
    updateImageSlot,
    isUpdatingImageSlot,
    // Post Export
    generatePostMeta,
    isGeneratingPostMeta,
    updatePostMeta,
    isUpdatingPostMeta,
    exportZip,
    isExportingZip,
  } = useProject(projectId);

  // Sync reference images from loaded project
  useEffect(() => {
    if (project?.imageConfig?.referenceImages) {
      setImageConfig(c => ({
        ...c,
        referenceImages: project.imageConfig.referenceImages
      }));
    }
  }, [project?.imageConfig?.referenceImages]);

  const handleArticleSubmit = async (data) => {
    try {
      const newProject = await createProject.mutateAsync(data);
      logger.log('[App] Project created:', newProject);
      setProjectId(newProject.id);
    } catch (error) {
      logger.error('[App] Failed to create project:', error);
    }
  };

  const handleSelectProject = (id) => {
    setProjectId(id);
    setForceStep(null); // Reset force step when selecting a new project
  };

  const handleGenerateContent = () => {
    generateContent({ imageConfig });
  };

  const handleRegenerate = (slotIndex) => {
    regenerateImage({ slotIndex });
  };

  const handleSelectGeneration = (slotIndex, generationIndex) => {
    selectGeneration({ slotIndex, generationIndex });
  };

  const handleRegenerateScenePrompt = (slotIndex) => {
    regenerateScenePrompt({ slotIndex });
  };

  const handleNewProject = () => {
    setProjectId(null);
    setForceStep(null);
  };

  // Determine current step
  const getStep = () => {
    if (!projectId) return 1;
    if (isLoading) return 2;
    // Allow force override for navigation
    if (forceStep !== null) return forceStep;
    if (!project?.contentBrief) return 2;
    return 3;
  };
  const step = getStep();

  // Show step 2 content only when we have a project loaded and either no content brief or forced to step 2
  const showStyleConfig = projectId && project && (forceStep === 2 || !project.contentBrief);
  
  // Check if project has generated images for enabling Step 4
  const hasGeneratedImages = project?.imageSlots?.some(slot => 
    slot.generations?.some(g => g.isSelected)
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header data-help="app-header" className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button 
              onClick={handleNewProject}
              className="flex items-center gap-3 hover:opacity-80 transition-opacity"
            >
              <img src="/logo.png" alt="PurpleOwl" className="h-10 w-10 rounded-xl" />
              <div className="text-left">
                <h1 className="text-xl font-bold font-display">Article Image Studio</h1>
                <p className="text-sm text-muted-foreground hidden sm:block">
                  Generate styled images for your articles
                </p>
              </div>
            </button>

            {/* Step Indicator */}
            <div className="hidden sm:flex items-center gap-2">
              {[1, 2, 3, 4].map((s) => {
                // Determine if this step is clickable
                const canClickStep1 = true; // Always can go back to projects
                const canClickStep2 = projectId && project; // Can go to config if project exists
                const canClickStep3 = project?.contentBrief; // Can go to results if content brief exists
                const canClickStep4 = hasGeneratedImages; // Can go to export if images exist
                
                const isClickable = 
                  (s === 1 && canClickStep1) ||
                  (s === 2 && canClickStep2) ||
                  (s === 3 && canClickStep3) ||
                  (s === 4 && canClickStep4);

                return (
                  <div
                    key={s}
                    className={`flex items-center ${s < 4 ? 'gap-2' : ''}`}
                  >
                    <button
                      onClick={() => {
                        if (s === 1) {
                          setProjectId(null);
                          setForceStep(null);
                        } else if (s === 2 && canClickStep2) {
                          setForceStep(2);
                        } else if (s === 3 && canClickStep3) {
                          setForceStep(3);
                        } else if (s === 4 && canClickStep4) {
                          setForceStep(4);
                        }
                      }}
                      disabled={!isClickable || s === step}
                      className={`
                        w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all
                        ${s < step ? 'bg-primary/20 text-primary' : ''}
                        ${s === step ? 'bg-primary text-primary-foreground' : ''}
                        ${s > step ? 'bg-muted text-muted-foreground' : ''}
                        ${isClickable && s !== step ? 'hover:ring-2 hover:ring-primary/50 cursor-pointer' : ''}
                        ${!isClickable || s === step ? 'cursor-default' : ''}
                      `}
                    >
                      {s}
                    </button>
                    {s < 4 && (
                      <div className={`w-8 h-0.5 ${s < step ? 'bg-primary/50' : 'bg-muted'}`} />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsTourOpen(true)}
                title="Help Tour"
                className="h-9 w-9"
              >
                <HelpCircle className="h-5 w-5" />
              </Button>
              <SettingsPanel />
              <ThemeToggle />
              {projectId && (
                <Button variant="ghost" size="sm" onClick={handleNewProject}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Back</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto space-y-8">

          {/* Step 1: Upload Article or Select Existing */}
          {!projectId && (
            <div className="animate-fade-in">
              <div className="max-w-2xl mx-auto space-y-6">
                <ArticleUpload
                  onArticleSubmit={handleArticleSubmit}
                  isLoading={createProject.isPending}
                />
                
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">
                      or continue with
                    </span>
                  </div>
                </div>

                <ProjectList onSelectProject={handleSelectProject} />
              </div>
            </div>
          )}

          {/* Loading state when fetching project */}
          {projectId && isLoading && (
            <div className="flex flex-col items-center justify-center py-20 gap-4 animate-fade-in">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">Loading project...</p>
            </div>
          )}

          {/* Step 2: Configure Style & Settings */}
          {showStyleConfig && (
            <div className="animate-fade-in space-y-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isEditingName ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="h-7 w-48 text-sm"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            updateProject.mutate({
                              id: projectId,
                              updates: { name: editedName }
                            });
                            setIsEditingName(false);
                          } else if (e.key === 'Escape') {
                            setIsEditingName(false);
                          }
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => {
                          updateProject.mutate({
                            id: projectId,
                            updates: { name: editedName }
                          });
                          setIsEditingName(false);
                        }}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setIsEditingName(false)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <Badge 
                      variant="outline" 
                      className="text-sm cursor-pointer hover:bg-accent"
                      onClick={() => {
                        setEditedName(project.name);
                        setIsEditingName(true);
                      }}
                    >
                      {project.name}
                      <Pencil className="h-3 w-3 ml-1 opacity-50" />
                    </Badge>
                  )}
                  <span className="text-sm text-muted-foreground">
                    {project.originalArticle.split(/\s+/).length} words
                  </span>
                  {project.contentBrief && (
                    <Badge variant="secondary" className="text-sm">
                      Has content brief
                    </Badge>
                  )}
                </div>
                {project.contentBrief && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setForceStep(null)}
                  >
                    View Content Brief
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                )}
              </div>

              {/* Article Editor */}
              <Card data-help="article-editor" className="border-dashed">
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-medium">Original Article (Markdown)</CardTitle>
                  <div className="flex items-center gap-2">
                    {isEditingArticle ? (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setIsEditingArticle(false);
                            setEditedArticle('');
                          }}
                          disabled={updateProject.isPending}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={async () => {
                            await updateProject.mutateAsync({
                              id: projectId,
                              updates: { originalArticle: editedArticle }
                            });
                            setIsEditingArticle(false);
                            setEditedArticle('');
                          }}
                          disabled={updateProject.isPending}
                        >
                          {updateProject.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Save className="h-4 w-4 mr-1" />
                              Save
                            </>
                          )}
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditedArticle(project.originalArticle);
                          setIsEditingArticle(true);
                        }}
                      >
                        <Edit3 className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {isEditingArticle ? (
                    <Textarea
                      value={editedArticle}
                      onChange={(e) => setEditedArticle(e.target.value)}
                      className="min-h-[250px] font-mono text-sm"
                      placeholder="Enter your article content (Markdown supported)..."
                    />
                  ) : (
                    <ScrollArea className="h-[200px]">
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{project.originalArticle}</ReactMarkdown>
                      </div>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>

              <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <StyleSelector
                    selectedStyle={imageConfig.style}
                    onStyleSelect={(style) => setImageConfig(c => ({ ...c, style }))}
                    disabled={isGeneratingContent}
                  />
                  <ColorPaletteSelector
                    selectedPalette={imageConfig.colorPalette}
                    onPaletteSelect={(palette) => setImageConfig(c => ({ ...c, colorPalette: palette }))}
                    disabled={isGeneratingContent}
                  />
                </div>
                <div className="space-y-6">
                  <ImageConfigPanel
                    config={imageConfig}
                    onChange={setImageConfig}
                  />
                  <ReferenceImageUpload
                    projectId={projectId}
                    referenceImages={imageConfig.referenceImages}
                    onImagesChange={(images) => setImageConfig(c => ({ ...c, referenceImages: images }))}
                    disabled={isGeneratingContent}
                  />
                </div>
              </div>

              <div data-help="generate-btn" className="flex justify-center pt-4">
                <Button
                  size="lg"
                  onClick={handleGenerateContent}
                  disabled={isGeneratingContent}
                  className="min-w-[280px] h-12 text-base"
                >
                  {isGeneratingContent ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Generating Content...
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-5 w-5 mr-2" />
                      Generate Content Brief & Prompts
                      <ArrowRight className="h-5 w-5 ml-2" />
                    </>
                  )}
                </Button>
              </div>

              {isGeneratingContent && (
                <p className="text-center text-sm text-muted-foreground animate-pulse">
                  AI is analyzing your article and creating content...
                </p>
              )}
            </div>
          )}

          {/* Step 3: Review Content Brief & Generate Images */}
          {project?.contentBrief && forceStep !== 2 && forceStep !== 4 && (
            <div className="animate-fade-in space-y-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isEditingName ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="h-7 w-48 text-sm"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            updateProject.mutate({
                              id: projectId,
                              updates: { name: editedName }
                            });
                            setIsEditingName(false);
                          } else if (e.key === 'Escape') {
                            setIsEditingName(false);
                          }
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => {
                          updateProject.mutate({
                            id: projectId,
                            updates: { name: editedName }
                          });
                          setIsEditingName(false);
                        }}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setIsEditingName(false)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <Badge 
                      variant="outline" 
                      className="text-sm cursor-pointer hover:bg-accent"
                      onClick={() => {
                        setEditedName(project.name);
                        setIsEditingName(true);
                      }}
                    >
                      {project.name}
                      <Pencil className="h-3 w-3 ml-1 opacity-50" />
                    </Badge>
                  )}
                  <Badge variant="secondary" className="text-sm capitalize">
                    {project.imageConfig.style}
                  </Badge>
                  <Badge variant="secondary" className="text-sm">
                    {project.imageConfig.aspectRatio}
                  </Badge>
                </div>
                {hasGeneratedImages && (
                  <Button
                    onClick={() => setForceStep(4)}
                    variant="outline"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Export as Blog Post
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                )}
              </div>

              <ContentBriefViewer 
                contentBrief={project.contentBrief} 
                contentBriefHistory={project.contentBriefHistory}
                originalArticle={project.originalArticle}
                imageSlots={project.imageSlots}
                projectId={projectId}
                onRegenerateContentBrief={regenerateContentBrief}
                isRegeneratingContentBrief={isRegeneratingContentBrief}
                onSelectContentBrief={selectContentBrief}
                onUpdateContentBrief={updateContentBrief}
                isUpdatingContentBrief={isUpdatingContentBrief}
              />

              <Separator className="my-8" />

              <ImageGallery
                imageSlots={project.imageSlots}
                projectId={projectId}
                onRegenerate={handleRegenerate}
                onSelectGeneration={handleSelectGeneration}
                onGenerateAll={generateImages}
                isGenerating={isGeneratingImages}
                regeneratingSlot={isRegenerating ? regeneratingSlot : null}
                onUpdateSlot={updateImageSlot}
                isUpdatingSlot={isUpdatingImageSlot}
                onRegenerateScenePrompt={handleRegenerateScenePrompt}
                regeneratingSceneSlot={isRegeneratingScenePrompt ? regeneratingSceneSlot : null}
              />

              {/* Button to go to Step 4 after images */}
              {hasGeneratedImages && (
                <div data-help="export-btn" className="flex justify-center pt-4">
                  <Button
                    size="lg"
                    onClick={() => setForceStep(4)}
                    className="min-w-[280px] h-12 text-base"
                  >
                    <Download className="h-5 w-5 mr-2" />
                    Export as Blog Post
                    <ArrowRight className="h-5 w-5 ml-2" />
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Export as Blog Post */}
          {forceStep === 4 && project && (
            <div className="animate-fade-in space-y-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isEditingName ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="h-7 w-48 text-sm"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            updateProject.mutate({
                              id: projectId,
                              updates: { name: editedName }
                            });
                            setIsEditingName(false);
                          } else if (e.key === 'Escape') {
                            setIsEditingName(false);
                          }
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => {
                          updateProject.mutate({
                            id: projectId,
                            updates: { name: editedName }
                          });
                          setIsEditingName(false);
                        }}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setIsEditingName(false)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <Badge 
                      variant="outline" 
                      className="text-sm cursor-pointer hover:bg-accent"
                      onClick={() => {
                        setEditedName(project.name);
                        setIsEditingName(true);
                      }}
                    >
                      {project.name}
                      <Pencil className="h-3 w-3 ml-1 opacity-50" />
                    </Badge>
                  )}
                  <Badge variant="secondary" className="text-sm capitalize">
                    {project.imageConfig?.style}
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setForceStep(3)}
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Images
                </Button>
              </div>

              <PostExportPanel
                project={project}
                onGeneratePostMeta={generatePostMeta}
                isGeneratingPostMeta={isGeneratingPostMeta}
                onUpdatePostMeta={updatePostMeta}
                isUpdatingPostMeta={isUpdatingPostMeta}
                onExportZip={exportZip}
                isExportingZip={isExportingZip}
              />
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t mt-auto">
        <div className="container mx-auto px-4 py-6">
          <p className="text-center text-sm text-muted-foreground">
            Powered by OpenAI & Google Gemini — Runs entirely in your browser
          </p>
        </div>
      </footer>

      <HelpTour
        steps={getTourSteps(step)}
        isOpen={isTourOpen}
        onOpen={() => setIsTourOpen(true)}
        onClose={() => setIsTourOpen(false)}
      />

      {/* First run setup modal */}
      {showFirstRun && (
        <FirstRunSetup onComplete={() => setShowFirstRun(false)} />
      )}

      <Toaster />
    </div>
  );
}

export default App;
