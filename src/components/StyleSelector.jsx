import { Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { styleImages } from '@/data/styleImages';

const STYLES = [
  {
    id: 'cartoon',
    name: 'Cartoon',
    description: 'Bold outlines, vibrant colors, animated film aesthetic',
    image: styleImages.cartoon,
    fallbackGradient: 'from-orange-500 to-pink-500'
  },
  {
    id: 'papercut',
    name: 'Papercut',
    description: 'Layered paper cutouts with shadows, handcrafted feel',
    image: styleImages.papercut,
    fallbackGradient: 'from-emerald-500 to-teal-500'
  },
  {
    id: '8bit',
    name: '8-Bit Pixel',
    description: 'Retro video game aesthetic, chunky pixels',
    image: styleImages['8bit'],
    fallbackGradient: 'from-violet-500 to-purple-500'
  },
  {
    id: 'isometric',
    name: 'Isometric',
    description: 'Clean geometric projection, technical illustration',
    image: styleImages.isometric,
    fallbackGradient: 'from-blue-500 to-cyan-500'
  }
];

export function StyleSelector({ selectedStyle, onStyleSelect, disabled }) {
  return (
    <div data-help="style-selector" className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold font-display">Select Visual Style</h3>
        <p className="text-sm text-muted-foreground">
          Choose an art style for your generated images. Each style creates a unique visual aesthetic.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {STYLES.map(style => {
          const isSelected = selectedStyle === style.id;

          return (
            <Card
              key={style.id}
              className={cn(
                'group cursor-pointer transition-all duration-300 overflow-hidden border-2',
                isSelected
                  ? 'ring-2 ring-primary ring-offset-2 border-primary'
                  : 'hover:border-primary/50 border-transparent',
                disabled && 'opacity-50 cursor-not-allowed'
              )}
              onClick={() => !disabled && onStyleSelect(style.id)}
            >
              <div className={cn(
                'relative h-32 overflow-hidden',
                `bg-gradient-to-br ${style.fallbackGradient}`
              )}>
                <img
                  src={style.image}
                  alt={style.name}
                  className={cn(
                    'w-full h-full object-cover transition-transform duration-300',
                    isSelected ? 'scale-105' : 'group-hover:scale-105'
                  )}
                  onError={(e) => {
                    // Hide image on error, fallback gradient will show
                    e.target.style.display = 'none';
                  }}
                />
                {isSelected && (
                  <div className="absolute top-2 right-2 bg-white rounded-full p-1 shadow-md">
                    <Check className="h-4 w-4 text-primary" />
                  </div>
                )}
              </div>
              <CardContent className="p-4">
                <h4 className="font-semibold text-sm mb-1">{style.name}</h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {style.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}





