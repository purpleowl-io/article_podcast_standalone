import { useState, useEffect } from 'react';
import { Settings, Key, Eye, EyeOff, Save, AlertCircle, CheckCircle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
} from '@/components/ui/dialog';
import { getSettings, saveSettings } from '@/services/storageService';

function validateGeminiKey(key) {
    if (!key) return null;
    const trimmed = key.trim();
    if (trimmed.length < 30 || trimmed.length > 60) return 'Key should be ~39 characters';
    if (!trimmed.startsWith('AIza')) return 'Gemini keys typically start with "AIza"';
    return null;
}

function validateOpenAIKey(key) {
    if (!key) return null;
    const trimmed = key.trim();
    if (trimmed.length < 20) return 'Key seems too short';
    if (!trimmed.startsWith('sk-')) return 'OpenAI keys start with "sk-"';
    return null;
}

export function SettingsPanel({ onSettingsChange }) {
    const [open, setOpen] = useState(false);
    const [settings, setLocalSettings] = useState({
        openaiApiKey: '',
        geminiApiKey: '',
    });
    const [showOpenAI, setShowOpenAI] = useState(false);
    const [showGemini, setShowGemini] = useState(false);
    const [saved, setSaved] = useState(false);
    const [hasKeys, setHasKeys] = useState(false);
    const [validationErrors, setValidationErrors] = useState({});

    useEffect(() => {
        const stored = getSettings();
        setLocalSettings(stored);
        setHasKeys(!!stored.geminiApiKey);
        setValidationErrors({});
    }, [open]);

    const handleSave = () => {
        const trimmed = {
            openaiApiKey: settings.openaiApiKey.trim(),
            geminiApiKey: settings.geminiApiKey.trim(),
        };

        const errors = {};
        const geminiErr = validateGeminiKey(trimmed.geminiApiKey);
        const openaiErr = validateOpenAIKey(trimmed.openaiApiKey);
        if (geminiErr) errors.geminiApiKey = geminiErr;
        if (openaiErr) errors.openaiApiKey = openaiErr;
        setValidationErrors(errors);

        if (Object.keys(errors).length > 0) return;

        saveSettings(trimmed);
        setLocalSettings(trimmed);
        setSaved(true);
        setHasKeys(!!trimmed.geminiApiKey);
        setTimeout(() => setSaved(false), 2000);
        if (onSettingsChange) {
            onSettingsChange(trimmed);
        }
    };

    const handleChange = (key, value) => {
        setLocalSettings(prev => ({ ...prev, [key]: value }));
        setSaved(false);
        if (validationErrors[key]) {
            setValidationErrors(prev => ({ ...prev, [key]: undefined }));
        }
    };

    // Only Gemini is required, OpenAI is optional
    const isConfigured = !!settings.geminiApiKey;
    const hasOpenAI = !!settings.openaiApiKey;
    const mode = hasOpenAI ? 'openai+gemini' : 'gemini-only';

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 relative">
                    <Settings className="h-4 w-4" />
                    {!hasKeys && (
                        <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-destructive" />
                    )}
                    <span className="sr-only">Settings</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Key className="h-5 w-5" />
                        API Configuration
                    </DialogTitle>
                    <DialogDescription>
                        Enter your API keys to enable AI features. Keys are stored locally in your browser.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    {/* Gemini API Key - Required */}
                    <div className="space-y-2">
                        <Label htmlFor="gemini-key" className="flex items-center gap-2">
                            Google Gemini API Key
                            <span className="text-xs text-destructive">(required)</span>
                            {settings.geminiApiKey ? (
                                <CheckCircle className="h-3 w-3 text-green-500" />
                            ) : (
                                <AlertCircle className="h-3 w-3 text-destructive" />
                            )}
                        </Label>
                        <div className="relative">
                            <Input
                                id="gemini-key"
                                type={showGemini ? 'text' : 'password'}
                                placeholder="AIza..."
                                value={settings.geminiApiKey}
                                onChange={(e) => handleChange('geminiApiKey', e.target.value)}
                                autoComplete="off"
                                className={`pr-10 ${validationErrors.geminiApiKey ? 'border-destructive' : ''}`}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-0 top-0 h-full px-3"
                                onClick={() => setShowGemini(!showGemini)}
                            >
                                {showGemini ? (
                                    <EyeOff className="h-4 w-4" />
                                ) : (
                                    <Eye className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Used for image generation and text (when OpenAI not provided)
                        </p>
                        {validationErrors.geminiApiKey && (
                            <p className="text-xs text-destructive">{validationErrors.geminiApiKey}</p>
                        )}
                    </div>

                    {/* OpenAI API Key - Optional */}
                    <div className="space-y-2">
                        <Label htmlFor="openai-key" className="flex items-center gap-2">
                            OpenAI API Key
                            <span className="text-xs text-muted-foreground">(optional)</span>
                            {settings.openaiApiKey && (
                                <CheckCircle className="h-3 w-3 text-green-500" />
                            )}
                        </Label>
                        <div className="relative">
                            <Input
                                id="openai-key"
                                type={showOpenAI ? 'text' : 'password'}
                                placeholder="sk-..."
                                value={settings.openaiApiKey}
                                onChange={(e) => handleChange('openaiApiKey', e.target.value)}
                                autoComplete="off"
                                className={`pr-10 ${validationErrors.openaiApiKey ? 'border-destructive' : ''}`}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-0 top-0 h-full px-3"
                                onClick={() => setShowOpenAI(!showOpenAI)}
                            >
                                {showOpenAI ? (
                                    <EyeOff className="h-4 w-4" />
                                ) : (
                                    <Eye className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Better quality for content briefs (uses Gemini if not provided)
                        </p>
                        {validationErrors.openaiApiKey && (
                            <p className="text-xs text-destructive">{validationErrors.openaiApiKey}</p>
                        )}
                    </div>

                    {/* Mode indicator */}
                    {isConfigured && (
                        <div className={`rounded-lg p-3 text-sm ${
                            mode === 'openai+gemini' 
                                ? 'bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400'
                                : 'bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400'
                        }`}>
                            <p className="flex items-center gap-2">
                                <Info className="h-4 w-4" />
                                {mode === 'openai+gemini' 
                                    ? 'Using OpenAI for text, Gemini for images'
                                    : 'Using Gemini for everything (text + images)'
                                }
                            </p>
                        </div>
                    )}

                    {!isConfigured && (
                        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-sm text-amber-600 dark:text-amber-400">
                            <p className="flex items-center gap-2">
                                <AlertCircle className="h-4 w-4" />
                                Google Gemini API key is required to use this app
                            </p>
                        </div>
                    )}
                </div>

                <DialogFooter>
                    <Button onClick={handleSave} disabled={saved}>
                        {saved ? (
                            <>
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Saved
                            </>
                        ) : (
                            <>
                                <Save className="h-4 w-4 mr-2" />
                                Save Settings
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// First-run modal that appears when no API keys are configured
export function FirstRunSetup({ onComplete }) {
    const [settings, setLocalSettings] = useState({
        openaiApiKey: '',
        geminiApiKey: '',
    });
    const [showOpenAI, setShowOpenAI] = useState(false);
    const [showGemini, setShowGemini] = useState(false);
    const [validationErrors, setValidationErrors] = useState({});

    const handleSave = () => {
        const trimmed = {
            openaiApiKey: settings.openaiApiKey.trim(),
            geminiApiKey: settings.geminiApiKey.trim(),
        };

        const errors = {};
        const geminiErr = validateGeminiKey(trimmed.geminiApiKey);
        const openaiErr = validateOpenAIKey(trimmed.openaiApiKey);
        if (geminiErr) errors.geminiApiKey = geminiErr;
        if (openaiErr) errors.openaiApiKey = openaiErr;
        setValidationErrors(errors);

        if (Object.keys(errors).length > 0) return;

        saveSettings(trimmed);
        if (onComplete) {
            onComplete(trimmed);
        }
    };

    const handleChange = (key, value) => {
        setLocalSettings(prev => ({ ...prev, [key]: value }));
        if (validationErrors[key]) {
            setValidationErrors(prev => ({ ...prev, [key]: undefined }));
        }
    };

    const isComplete = !!settings.geminiApiKey;
    const hasOpenAI = !!settings.openaiApiKey;

    return (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-card border rounded-xl shadow-lg max-w-md w-full p-6 space-y-6">
                <div className="text-center space-y-2">
                    <div className="mx-auto w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Key className="h-6 w-6 text-primary" />
                    </div>
                    <h2 className="text-xl font-semibold">Welcome! Let's get started</h2>
                    <p className="text-sm text-muted-foreground">
                        Enter your API key to enable AI-powered content generation.
                        Keys are stored locally in your browser.
                    </p>
                </div>

                <div className="space-y-4">
                    {/* Gemini API Key - Required */}
                    <div className="space-y-2">
                        <Label htmlFor="setup-gemini-key" className="flex items-center gap-2">
                            Google Gemini API Key
                            <span className="text-xs text-destructive">(required)</span>
                        </Label>
                        <div className="relative">
                            <Input
                                id="setup-gemini-key"
                                type={showGemini ? 'text' : 'password'}
                                placeholder="AIza..."
                                value={settings.geminiApiKey}
                                onChange={(e) => handleChange('geminiApiKey', e.target.value)}
                                autoComplete="off"
                                className={`pr-10 ${validationErrors.geminiApiKey ? 'border-destructive' : ''}`}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-0 top-0 h-full px-3"
                                onClick={() => setShowGemini(!showGemini)}
                            >
                                {showGemini ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Powers image generation and text (when OpenAI not provided)
                        </p>
                        {validationErrors.geminiApiKey && (
                            <p className="text-xs text-destructive">{validationErrors.geminiApiKey}</p>
                        )}
                    </div>

                    {/* OpenAI API Key - Optional */}
                    <div className="space-y-2">
                        <Label htmlFor="setup-openai-key" className="flex items-center gap-2">
                            OpenAI API Key
                            <span className="text-xs text-muted-foreground">(optional)</span>
                        </Label>
                        <div className="relative">
                            <Input
                                id="setup-openai-key"
                                type={showOpenAI ? 'text' : 'password'}
                                placeholder="sk-..."
                                value={settings.openaiApiKey}
                                onChange={(e) => handleChange('openaiApiKey', e.target.value)}
                                autoComplete="off"
                                className={`pr-10 ${validationErrors.openaiApiKey ? 'border-destructive' : ''}`}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-0 top-0 h-full px-3"
                                onClick={() => setShowOpenAI(!showOpenAI)}
                            >
                                {showOpenAI ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Better quality for content briefs (uses Gemini if not provided)
                        </p>
                        {validationErrors.openaiApiKey && (
                            <p className="text-xs text-destructive">{validationErrors.openaiApiKey}</p>
                        )}
                    </div>

                    {/* Mode indicator */}
                    {isComplete && (
                        <div className={`rounded-lg p-3 text-sm ${
                            hasOpenAI 
                                ? 'bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400'
                                : 'bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400'
                        }`}>
                            <p className="flex items-center gap-2">
                                <Info className="h-4 w-4" />
                                {hasOpenAI 
                                    ? 'Will use OpenAI for text, Gemini for images'
                                    : 'Will use Gemini for everything'
                                }
                            </p>
                        </div>
                    )}
                </div>

                <Button onClick={handleSave} className="w-full" disabled={!isComplete}>
                    Get Started
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                    Get your API key from{' '}
                    <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="underline">
                        Google AI Studio
                    </a>
                    {' '}(free tier available)
                </p>
            </div>
        </div>
    );
}

