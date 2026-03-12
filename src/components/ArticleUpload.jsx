import { useState, useCallback } from 'react';
import { Upload, FileText, X, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export function ArticleUpload({ onArticleSubmit, isLoading }) {
  const [articleText, setArticleText] = useState('');
  const [file, setFile] = useState(null);
  const [projectName, setProjectName] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState(null);

  const validateAndSetFile = useCallback((f) => {
    if (!f) return;
    if (f.size > MAX_FILE_SIZE) {
      setFileError(`File is too large (${(f.size / 1024 / 1024).toFixed(1)} MB). Maximum is 10 MB.`);
      setFile(null);
      return;
    }
    setFileError(null);
    setFile(f);
  }, []);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  }, [validateAndSetFile]);

  const handleSubmit = () => {
    onArticleSubmit({
      name: projectName || 'Untitled Project',
      article: articleText,
      articleFile: file
    });
  };

  const canSubmit = (articleText.trim().length > 0 || file) && !isLoading;

  return (
    <Card data-help="article-upload" className="overflow-hidden border-0 shadow-xl bg-gradient-to-br from-card via-card to-accent/5">
      <CardHeader className="space-y-1 pb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <CardTitle className="font-display text-2xl">Create New Project</CardTitle>
        </div>
        <CardDescription>
          Upload your article and generate illustrated content with AI
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="projectName" className="text-sm font-medium">
            Project Name
          </Label>
          <Input
            type="text"
            id="projectName"
            name="projectName"
            placeholder="My Project"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            onInput={(e) => setProjectName(e.target.value)}
            autoComplete="off"
            className="bg-background/50"
          />
        </div>

        <Tabs defaultValue="paste" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-muted/50">
            <TabsTrigger value="paste" className="data-[state=active]:bg-background">
              Paste Text
            </TabsTrigger>
            <TabsTrigger value="upload" className="data-[state=active]:bg-background">
              Upload File
            </TabsTrigger>
          </TabsList>

          <TabsContent value="paste" className="space-y-2 mt-4">
            <Label htmlFor="article" className="text-sm font-medium">
              Article Content
            </Label>
            <Textarea
              id="article"
              placeholder="Paste your article text here..."
              value={articleText}
              onChange={(e) => setArticleText(e.target.value)}
              className="min-h-[220px] bg-background/50 resize-none"
            />
            <p className="text-xs text-muted-foreground">
              {articleText.length > 0 && `${articleText.split(/\s+/).filter(Boolean).length} words`}
            </p>
          </TabsContent>

          <TabsContent value="upload" className="mt-4">
            <div
              className={`
                relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200
                ${dragActive
                  ? 'border-primary bg-primary/5 scale-[1.01]'
                  : 'border-muted-foreground/25 hover:border-muted-foreground/40'
                }
                ${file ? 'bg-muted/30' : ''}
              `}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium">{file.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setFile(null)}
                    className="ml-2"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
                    <Upload className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">
                    Drag and drop your article file here, or
                  </p>
                  <Label htmlFor="fileInput" className="cursor-pointer">
                    <Button variant="secondary" asChild className="pointer-events-none">
                      <span>Browse Files</span>
                    </Button>
                  </Label>
                  <Input
                    id="fileInput"
                    type="file"
                    accept=".txt,.md,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      validateAndSetFile(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                  <p className="text-xs text-muted-foreground mt-3">
                    Supports .txt, .md, .pdf (max 10MB)
                  </p>
                </>
              )}
              {fileError && (
                <p className="text-xs text-destructive mt-2">{fileError}</p>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <Button
          onClick={handleSubmit}
          disabled={!canSubmit}
          size="lg"
          className="w-full font-medium"
        >
          {isLoading ? (
            <>
              <div className="h-4 w-4 mr-2 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Creating Project...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Create Project
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}





