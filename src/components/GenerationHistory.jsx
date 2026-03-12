import { Check } from 'lucide-react';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

export function GenerationHistory({ generations, currentIndex, onSelect }) {
  return (
    <div className="border-t bg-muted/20 px-4 py-3">
      <p className="text-xs font-medium text-muted-foreground mb-2">
        Previous Versions
      </p>
      <ScrollArea className="w-full whitespace-nowrap">
        <div className="flex gap-2">
          {generations.map((gen, idx) => (
            <button
              key={idx}
              onClick={() => onSelect(idx)}
              className={cn(
                'relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden transition-all duration-200',
                'ring-2 ring-offset-1 ring-offset-background',
                idx === currentIndex
                  ? 'ring-primary scale-105'
                  : 'ring-transparent hover:ring-muted-foreground/50 hover:scale-102'
              )}
            >
              <img
                src={gen.thumbnailUrl || gen.imageUrl}
                alt={`Version ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              {idx === currentIndex && (
                <div className="absolute top-1 right-1 bg-primary rounded-full p-0.5 shadow-sm">
                  <Check className="h-2.5 w-2.5 text-primary-foreground" />
                </div>
              )}
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent py-1">
                <span className="text-[10px] text-white font-medium">
                  v{idx + 1}
                </span>
              </div>
            </button>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}





