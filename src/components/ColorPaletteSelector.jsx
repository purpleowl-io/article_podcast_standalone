import { useState, useCallback } from 'react';
import { Palette, Upload, Loader2, Check, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import api from '@/lib/api';

const PRESET_PALETTES = [
  {
    id: 'corporate_purple',
    name: 'Corporate Purple',
    description: 'Professional purple theme',
    colors: ['#7C3AED', '#A78BFA', '#C4B5FD', '#EDE9FE', '#1F2937', '#F9FAFB'],
  },
  {
    id: 'ocean_blue',
    name: 'Ocean Blue',
    description: 'Calm and trustworthy',
    colors: ['#0EA5E9', '#38BDF8', '#7DD3FC', '#E0F2FE', '#0C4A6E', '#F8FAFC'],
  },
  {
    id: 'warm_sunset',
    name: 'Warm Sunset',
    description: 'Energetic oranges',
    colors: ['#F97316', '#FB923C', '#FDBA74', '#FFF7ED', '#7C2D12', '#FFFBEB'],
  },
  {
    id: 'forest_green',
    name: 'Forest Green',
    description: 'Natural and eco',
    colors: ['#16A34A', '#4ADE80', '#86EFAC', '#DCFCE7', '#14532D', '#F0FDF4'],
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    description: 'Clean grayscale',
    colors: ['#18181B', '#3F3F46', '#71717A', '#A1A1AA', '#E4E4E7', '#FAFAFA'],
  },
  {
    id: 'candy_pink',
    name: 'Candy Pink',
    description: 'Playful pinks',
    colors: ['#EC4899', '#F472B6', '#FBCFE8', '#FDF2F8', '#831843', '#FFF1F2'],
  },
  {
    id: 'earth_tones',
    name: 'Earth Tones',
    description: 'Warm browns',
    colors: ['#A16207', '#CA8A04', '#FDE047', '#FEF9C3', '#422006', '#FEFCE8'],
  },
  {
    id: 'tech_cyan',
    name: 'Tech Cyan',
    description: 'Modern digital',
    colors: ['#06B6D4', '#22D3EE', '#67E8F9', '#CFFAFE', '#164E63', '#083344'],
  },
];

export function ColorPaletteSelector({ selectedPalette, onPaletteSelect, disabled }) {
  const [isExtracting, setIsExtracting] = useState(false);
  const [customPalette, setCustomPalette] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const { toast } = useToast();

  const handleFileUpload = useCallback(async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file',
        description: 'Please upload an image file',
        variant: 'destructive',
      });
      return;
    }

    setIsExtracting(true);
    try {
      const formData = new FormData();
      formData.append('image', file);

      const { data } = await api.post('/projects/color-palettes/extract', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const extractedPalette = {
        id: 'custom_extracted',
        type: 'extracted',
        name: data.name,
        colors: data.colors,
        promptDescription: data.promptDescription,
      };

      setCustomPalette(extractedPalette);
      onPaletteSelect(extractedPalette);
      
      toast({
        title: 'Palette extracted!',
        description: `Created "${data.name}" with ${data.colors.length} colors`,
      });
    } catch (error) {
      toast({
        title: 'Extraction failed',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsExtracting(false);
    }
  }, [onPaletteSelect, toast]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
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
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  }, [handleFileUpload]);

  const isSelected = (paletteId) => {
    if (!selectedPalette) return false;
    return selectedPalette.id === paletteId || selectedPalette.presetId === paletteId;
  };

  return (
    <Card data-help="color-palette" className="border-0 shadow-lg bg-gradient-to-br from-card to-muted/20">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/10">
            <Palette className="h-5 w-5 text-primary" />
          </div>
          <CardTitle className="text-base font-display">Color Palette</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Preset Palettes */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Preset Palettes</Label>
          <div className="grid grid-cols-2 gap-2">
            {PRESET_PALETTES.map((palette) => (
              <button
                key={palette.id}
                onClick={() => onPaletteSelect({ ...palette, type: 'preset', presetId: palette.id })}
                disabled={disabled}
                className={cn(
                  'p-3 rounded-lg border text-left transition-all',
                  'hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-primary/50',
                  isSelected(palette.id) && 'border-primary bg-primary/5 ring-2 ring-primary/30',
                  disabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium truncate">{palette.name}</span>
                  {isSelected(palette.id) && (
                    <Check className="h-3 w-3 text-primary flex-shrink-0" />
                  )}
                </div>
                <div className="flex gap-0.5">
                  {palette.colors.slice(0, 5).map((color, idx) => (
                    <div
                      key={idx}
                      className="h-4 flex-1 rounded-sm first:rounded-l last:rounded-r"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Extracted Palette */}
        {customPalette && (
          <div className="space-y-2">
            <Label className="text-sm font-medium">Extracted Palette</Label>
            <button
              onClick={() => onPaletteSelect(customPalette)}
              disabled={disabled}
              className={cn(
                'w-full p-3 rounded-lg border text-left transition-all',
                'hover:bg-accent/50',
                isSelected('custom_extracted') && 'border-primary bg-primary/5 ring-2 ring-primary/30'
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3 w-3 text-primary" />
                  <span className="text-xs font-medium">{customPalette.name}</span>
                </div>
                {isSelected('custom_extracted') && (
                  <Check className="h-3 w-3 text-primary" />
                )}
              </div>
              <div className="flex gap-0.5">
                {customPalette.colors.slice(0, 6).map((color, idx) => (
                  <div
                    key={idx}
                    className="h-4 flex-1 rounded-sm first:rounded-l last:rounded-r"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </button>
          </div>
        )}

        {/* Upload to Extract */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Extract from Image</Label>
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={cn(
              'border-2 border-dashed rounded-lg p-4 text-center transition-all',
              'hover:border-primary/50 hover:bg-primary/5',
              isDragging && 'border-primary bg-primary/10',
              disabled && 'opacity-50 pointer-events-none'
            )}
          >
            {isExtracting ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs text-muted-foreground">Analyzing colors...</span>
              </div>
            ) : (
              <>
                <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-2" />
                <p className="text-xs text-muted-foreground mb-2">
                  Drag & drop an image or
                </p>
                <label>
                  <input
                    type="file"
                    accept="image/*"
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
                    <span className="cursor-pointer">Browse</span>
                  </Button>
                </label>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
