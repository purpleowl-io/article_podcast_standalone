import { useState, useEffect } from 'react';
import { Monitor, Smartphone, Square, LayoutGrid } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { getSetting, updateSetting } from '@/services/storageService';

const ASPECT_RATIOS = [
  { id: '16:9', name: '16:9', icon: Monitor, description: 'Landscape' },
  { id: '9:16', name: '9:16', icon: Smartphone, description: 'Portrait' },
  { id: '1:1', name: '1:1', icon: Square, description: 'Square' },
  { id: '4:3', name: '4:3', icon: LayoutGrid, description: 'Classic' },
];

const RESOLUTIONS = [
  { id: 'standard', name: 'Standard', description: '1024px - Faster' },
  { id: 'high', name: 'High', description: '1536px - Better quality' },
];

const IMAGE_MODELS = [
  { id: 'gemini-3.1-flash-image-preview', name: 'Gemini 3.1 Flash', description: 'Fast & reliable' },
  { id: 'gemini-3-pro-image-preview', name: 'Gemini 3 Pro', description: 'Best quality' },
];

const TEXT_MODELS = [
  { id: 'gpt-5.2-instant', name: 'GPT-5.2 Instant', description: 'Fast & cost-effective' },
  { id: 'gpt-5.4', name: 'GPT-5.4', description: 'Best quality' },
];

const IMAGE_COUNTS = [4, 6, 8, 10, 12];

export function ImageConfigPanel({ config, onChange }) {
  const [textModel, setTextModel] = useState(() => getSetting('textModel') || 'gpt-5.2-instant');

  useEffect(() => {
    updateSetting('textModel', textModel);
  }, [textModel]);

  const hasOpenAI = !!getSetting('openaiApiKey');

  return (
    <Card data-help="image-config" className="border-0 shadow-lg bg-gradient-to-br from-card to-muted/20">
      <CardHeader className="pb-4">
        <CardTitle className="text-base font-display">Image Settings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Image Model */}
        <div className="space-y-3">
          <Label htmlFor="imageModel" className="text-sm font-medium">AI Model</Label>
          <Select
            value={config.imageModel || 'gemini-3.1-flash-image-preview'}
            onValueChange={(value) => onChange({ ...config, imageModel: value })}
          >
            <SelectTrigger id="imageModel" className="bg-background/50">
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent>
              {IMAGE_MODELS.map(model => (
                <SelectItem key={model.id} value={model.id}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{model.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {model.description}
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Text Model (OpenAI) */}
        {hasOpenAI && (
          <div className="space-y-3">
            <Label htmlFor="textModel" className="text-sm font-medium">Text Model (OpenAI)</Label>
            <Select
              value={textModel}
              onValueChange={setTextModel}
            >
              <SelectTrigger id="textModel" className="bg-background/50">
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent>
                {TEXT_MODELS.map(model => (
                  <SelectItem key={model.id} value={model.id}>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{model.name}</span>
                      <span className="text-muted-foreground text-xs">
                        {model.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Aspect Ratio */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">Aspect Ratio</Label>
          <RadioGroup
            value={config.aspectRatio}
            onValueChange={(value) => onChange({ ...config, aspectRatio: value })}
            className="grid grid-cols-2 gap-2"
          >
            {ASPECT_RATIOS.map(ratio => {
              const Icon = ratio.icon;
              const isSelected = config.aspectRatio === ratio.id;
              return (
                <Label
                  key={ratio.id}
                  htmlFor={ratio.id}
                  className={cn(
                    'flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-all',
                    'hover:bg-accent/50',
                    isSelected && 'border-primary bg-primary/5'
                  )}
                >
                  <RadioGroupItem value={ratio.id} id={ratio.id} className="sr-only" />
                  <Icon className={cn(
                    'h-4 w-4',
                    isSelected ? 'text-primary' : 'text-muted-foreground'
                  )} />
                  <div className="flex-1 min-w-0">
                    <div className={cn(
                      'font-medium text-sm',
                      isSelected && 'text-primary'
                    )}>
                      {ratio.name}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {ratio.description}
                    </div>
                  </div>
                </Label>
              );
            })}
          </RadioGroup>
        </div>

        {/* Resolution */}
        <div className="space-y-3">
          <Label htmlFor="resolution" className="text-sm font-medium">Resolution</Label>
          <Select
            value={config.resolution}
            onValueChange={(value) => onChange({ ...config, resolution: value })}
          >
            <SelectTrigger id="resolution" className="bg-background/50">
              <SelectValue placeholder="Select resolution" />
            </SelectTrigger>
            <SelectContent>
              {RESOLUTIONS.map(res => (
                <SelectItem key={res.id} value={res.id}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{res.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {res.description}
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Image Count */}
        <div className="space-y-3">
          <Label htmlFor="imageCount" className="text-sm font-medium">Number of Images</Label>
          <Select
            value={config.imageCount?.toString() || '8'}
            onValueChange={(value) => onChange({ ...config, imageCount: parseInt(value) })}
          >
            <SelectTrigger id="imageCount" className="bg-background/50">
              <SelectValue placeholder="Select count" />
            </SelectTrigger>
            <SelectContent>
              {IMAGE_COUNTS.map(count => (
                <SelectItem key={count} value={count.toString()}>
                  {count} images
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            More images = better article coverage
          </p>
        </div>
      </CardContent>
    </Card>
  );
}





