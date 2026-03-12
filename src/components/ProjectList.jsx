import { FolderOpen, Trash2, Clock, FileText, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useProjects, useDeleteProject } from '@/hooks/useProject';
import { cn } from '@/lib/utils';

export function ProjectList({ onSelectProject }) {
  const { data: projects, isLoading, error } = useProjects();
  const deleteProject = useDeleteProject();

  if (isLoading) {
    return (
      <Card data-help="project-list" className="border-dashed">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card data-help="project-list" className="border-dashed border-destructive/50">
        <CardContent className="py-8 text-center">
          <p className="text-sm text-destructive">Failed to load projects</p>
        </CardContent>
      </Card>
    );
  }

  if (!projects || projects.length === 0) {
    return (
      <Card data-help="project-list" className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-8 gap-2">
          <FolderOpen className="h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">No projects yet</p>
          <p className="text-xs text-muted-foreground">Create your first project above</p>
        </CardContent>
      </Card>
    );
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleDelete = async (e, projectId) => {
    e.stopPropagation();
    if (confirm('Delete this project?')) {
      deleteProject.mutate(projectId);
    }
  };

  return (
    <Card data-help="project-list">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-base">Your Projects</CardTitle>
        </div>
        <CardDescription>
          {projects.length} project{projects.length !== 1 ? 's' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[280px]">
          <div className="space-y-1 p-4 pt-0">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => onSelectProject(project.id)}
                className={cn(
                  'w-full text-left p-3 rounded-lg transition-colors',
                  'hover:bg-accent group',
                  'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="font-medium text-sm truncate">
                        {project.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{formatDate(project.createdAt)}</span>
                      {project.imageConfig?.style && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 capitalize">
                          {project.imageConfig.style}
                        </Badge>
                      )}
                      <Badge 
                        variant={project.status === 'ready' ? 'default' : 'outline'}
                        className="text-[10px] px-1.5 py-0"
                      >
                        {project.status}
                      </Badge>
                    </div>
                  </div>
                  <div
                    role="button"
                    tabIndex={0}
                    className="h-8 w-8 flex items-center justify-center rounded-md opacity-0 group-hover:opacity-100 transition-opacity shrink-0 hover:bg-accent"
                    onClick={(e) => handleDelete(e, project.id)}
                    onKeyDown={(e) => e.key === 'Enter' && handleDelete(e, project.id)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

