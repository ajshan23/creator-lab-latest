'use client';

import React, { useRef } from 'react';
import { Theme, DesignState, ShirtSize, SleeveLength, FabricType, DesignPlacement } from '@/types';
import {
    Wand2, Loader2, ShoppingCart, Sparkles, BrainCircuit,
    Scissors, Layers, Download, Truck, Shield, Star,
    AlertCircle, Upload, X, Image, Focus, Maximize2
} from 'lucide-react';
import { usePixabaySearch, PixabayImage } from '@/services/pixabayService';

interface DesignControlsProps {
    state: DesignState;
    updateState: (updates: Partial<DesignState>) => void;
    onGenerateArt: () => void;
    onGenerateDescription: () => void;
    onEnhancePrompt: () => void;
    onDownload: () => void;
    onUploadImage: (imageData: string | null) => void;
    isGeneratingDescription: boolean;
    isEnhancing: boolean;
    error?: string | null;
}

const SHIRT_COLORS = [
    { hex: '#0f0f0f', name: 'Jet Black' },
    { hex: '#ffffff', name: 'White' },
    { hex: '#1e293b', name: 'Navy' },
    { hex: '#ef4444', name: 'Red' },
    { hex: '#3b82f6', name: 'Blue' },
    { hex: '#22c55e', name: 'Green' },
    { hex: '#a855f7', name: 'Purple' },
    { hex: '#f59e0b', name: 'Amber' },
];

const DesignControls: React.FC<DesignControlsProps> = ({
    state,
    updateState,
    onGenerateArt,
    onGenerateDescription,
    onEnhancePrompt,
    onDownload,
    onUploadImage,
    isGeneratingDescription,
    isEnhancing,
    error
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { images: pixabaySuggestions, isLoading: isPixabayLoading } = usePixabaySearch(state.prompt);

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            if (!file.type.startsWith('image/')) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                const result = e.target?.result as string;
                onUploadImage(result);
            };
            reader.readAsDataURL(file);
        }
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handlePixabayImageSelect = async (image: PixabayImage) => {
        try {
            const response = await fetch(image.webformatURL);
            const blob = await response.blob();
            const reader = new FileReader();
            reader.onload = (e) => {
                const result = e.target?.result as string;
                onUploadImage(result);
            };
            reader.readAsDataURL(blob);
        } catch (err) {
            console.error('Failed to load Pixabay image:', err);
        }
    };

    return (
        <div className="controls-panel">

            {/* ── Panel Header ── */}
            <div className="controls-header">
                <div className="product-eyebrow">Creator Series · Limited Edition</div>
                <h1 className="product-title">Custom AI T-Shirt</h1>
                <div className="product-meta">
                    <span className="product-tag">Algorithm 2.0</span>
                    <span className="product-tag">Made-to-order</span>
                </div>
            </div>

            {/* ── Scrollable Body ── */}
            <div className="controls-body">

                {/* Error */}
                {error && (
                    <div style={{ padding: '16px 24px 0' }}>
                        <div className="error-message">
                            <AlertCircle size={14} style={{ flexShrink: 0 }} />
                            {error}
                        </div>
                    </div>
                )}

                {/* ── Step 1 — Style Theme ── */}
                <div className="step-section">
                    <div className="step-header">
                        <div className="step-number">1</div>
                        <span className="step-label">Choose a Style Theme</span>
                    </div>
                    <div className="theme-grid">
                        {Object.values(Theme).map((theme) => (
                            <button
                                key={theme}
                                onClick={() => updateState({ theme })}
                                className={`theme-pill ${state.theme === theme ? 'active' : ''}`}
                            >
                                {theme}
                            </button>
                        ))}
                    </div>
                </div>

                {/* ── Step 2 — Design Description ── */}
                <div className="step-section">
                    <div className="step-header">
                        <div className="step-number">2</div>
                        <span className="step-label">Describe Your Design</span>
                    </div>

                    <div className="ai-buttons">
                        <button
                            onClick={onEnhancePrompt}
                            disabled={isEnhancing || !state.prompt.trim()}
                            className="ai-btn"
                        >
                            {isEnhancing
                                ? <Loader2 size={12} className="animate-spin" />
                                : <Sparkles size={12} />
                            }
                            Enhance
                        </button>
                        <button
                            onClick={onGenerateDescription}
                            disabled={isGeneratingDescription}
                            className="ai-btn"
                        >
                            {isGeneratingDescription
                                ? <Loader2 size={12} className="animate-spin" />
                                : <BrainCircuit size={12} />
                            }
                            {isGeneratingDescription ? 'Thinking…' : 'Random Idea'}
                        </button>
                    </div>

                    <div className="input-group">
                        <textarea
                            value={state.prompt}
                            onChange={(e) => updateState({ prompt: e.target.value })}
                            placeholder={`Describe your ${state.theme} design… e.g., "A majestic wolf howling at a neon moon"`}
                            className="text-input"
                            rows={3}
                        />
                    </div>

                    {/* Pixabay suggestions */}
                    {state.prompt.trim().length >= 3 && (
                        <div className="pexels-suggestions">
                            <div className="pexels-header">
                                <Image size={13} />
                                <span>Image Suggestions</span>
                                {isPixabayLoading && <Loader2 size={12} className="animate-spin" />}
                            </div>
                            {pixabaySuggestions.length > 0 ? (
                                <div className="pexels-grid">
                                    {pixabaySuggestions.map((image) => (
                                        <button
                                            key={image.id}
                                            onClick={() => handlePixabayImageSelect(image)}
                                            className="pexels-image-btn"
                                            title={`Photo by ${image.user}`}
                                        >
                                            <img src={image.previewURL} alt={image.tags || 'suggestion'} />
                                        </button>
                                    ))}
                                </div>
                            ) : !isPixabayLoading && (
                                <p className="pexels-empty">No suggestions. Try a different description.</p>
                            )}
                            <p className="pexels-credit">
                                Photos by <a href="https://pixabay.com" target="_blank" rel="noopener noreferrer">Pixabay</a>
                            </p>
                        </div>
                    )}

                    <button
                        onClick={onGenerateArt}
                        disabled={state.isGenerating || !state.prompt.trim()}
                        className="btn-generate"
                    >
                        {state.isGenerating ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                Generating…
                            </>
                        ) : (
                            <>
                                <Wand2 size={16} />
                                Generate Design
                            </>
                        )}
                    </button>
                </div>

                {/* ── Step 3 — Upload Your Own ── */}
                <div className="step-section">
                    <div className="step-header">
                        <div className="step-number">3</div>
                        <span className="step-label">Or Upload Your Own Artwork</span>
                    </div>

                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        accept="image/*"
                        style={{ display: 'none' }}
                        id="upload-image-input"
                    />

                    {state.generatedImageBase64 && state.uploadedImage ? (
                        <div className="upload-preview">
                            <img
                                src={state.generatedImageBase64}
                                alt="Uploaded design"
                                className="upload-preview-image"
                            />
                            <button
                                onClick={() => onUploadImage(null)}
                                className="upload-remove-btn"
                                title="Remove"
                            >
                                <X size={14} />
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="upload-btn"
                        >
                            <div className="upload-btn-icon">
                                <Upload size={16} />
                            </div>
                            Click to upload image
                        </button>
                    )}
                    <p className="upload-hint">PNG · JPG · WebP — transparent background works best</p>
                </div>

                {/* ── Design Placement (visible when design is present) ── */}
                {state.generatedImageBase64 && (
                    <div className="step-section">
                        <div className="step-header">
                            <div className="step-number"><Focus size={13} /></div>
                            <span className="step-label">Design Placement</span>
                        </div>
                        <div className="placement-grid">
                            {Object.values(DesignPlacement).map((place) => {
                                const isActive = state.designPlacement === place;
                                return (
                                    <button
                                        key={place}
                                        onClick={() => updateState({ designPlacement: place as DesignPlacement })}
                                        className={`placement-option ${isActive ? 'active' : ''}`}
                                        title={place}
                                    >
                                        <div className="placement-icon">
                                            {/* Mini T-shirt SVG with placement highlight */}
                                            <svg viewBox="0 0 60 70" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                {/* T-shirt outline */}
                                                <path
                                                    d="M15 10 L5 20 L12 25 L12 62 L48 62 L48 25 L55 20 L45 10 L38 15 Q30 19 22 15 Z"
                                                    stroke="currentColor"
                                                    strokeWidth="1.5"
                                                    fill="none"
                                                    opacity={0.4}
                                                />
                                                {/* Placement highlight area */}
                                                {place === DesignPlacement.FULL && (
                                                    <rect x="14" y="20" width="32" height="38" rx="2" fill="currentColor" opacity={0.18} stroke="currentColor" strokeWidth="0.8" />
                                                )}
                                                {place === DesignPlacement.CENTER_CHEST && (
                                                    <rect x="20" y="22" width="20" height="16" rx="2" fill="currentColor" opacity={0.22} stroke="currentColor" strokeWidth="0.8" />
                                                )}
                                                {place === DesignPlacement.LEFT_CHEST && (
                                                    <rect x="32" y="20" width="10" height="10" rx="1.5" fill="currentColor" opacity={0.22} stroke="currentColor" strokeWidth="0.8" />
                                                )}
                                                {place === DesignPlacement.LARGE_FRONT && (
                                                    <rect x="17" y="20" width="26" height="28" rx="2" fill="currentColor" opacity={0.18} stroke="currentColor" strokeWidth="0.8" />
                                                )}
                                            </svg>
                                        </div>
                                        <span className="placement-label">{place}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ── Step 4 — Shirt Options ── */}
                <div className="step-section">
                    <div className="step-header">
                        <div className="step-number">4</div>
                        <span className="step-label">Sleeve &amp; Fabric</span>
                    </div>
                    <div className="option-grid">
                        <div>
                            <div className="option-group-label">
                                <Scissors size={12} /> Sleeve
                            </div>
                            <div className="option-list">
                                {Object.values(SleeveLength).map((length) => (
                                    <button
                                        key={length}
                                        onClick={() => updateState({ sleeveLength: length })}
                                        className={`option-card ${state.sleeveLength === length ? 'active' : ''}`}
                                    >
                                        {length}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <div className="option-group-label">
                                <Layers size={12} /> Fabric
                            </div>
                            <div className="option-list">
                                {Object.values(FabricType).map((fabric) => (
                                    <button
                                        key={fabric}
                                        onClick={() => updateState({ fabric })}
                                        className={`option-card ${state.fabric === fabric ? 'active' : ''}`}
                                    >
                                        {fabric}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Step 5 — Color ── */}
                <div className="step-section">
                    <div className="step-header">
                        <div className="step-number">5</div>
                        <span className="step-label">Shirt Color</span>
                    </div>
                    <div className="color-swatches">
                        {SHIRT_COLORS.map((color) => (
                            <button
                                key={color.hex}
                                onClick={() => updateState({ shirtColor: color.hex })}
                                className={`color-swatch ${state.shirtColor === color.hex ? 'active' : ''}`}
                                style={{ backgroundColor: color.hex }}
                                title={color.name}
                            />
                        ))}
                        <div className="custom-color-picker">
                            <input
                                type="color"
                                value={state.shirtColor}
                                onChange={(e) => updateState({ shirtColor: e.target.value })}
                                className="color-input"
                                title="Custom color"
                            />
                            <span className="custom-color-label">Custom</span>
                        </div>
                    </div>
                </div>

                {/* ── Step 6 — Size ── */}
                <div className="step-section">
                    <div className="step-header">
                        <div className="step-number">6</div>
                        <span className="step-label">Select Size</span>
                    </div>
                    <div className="size-grid">
                        {Object.values(ShirtSize).map((size) => (
                            <button
                                key={size}
                                onClick={() => updateState({ size })}
                                className={`size-btn ${state.size === size ? 'active' : ''}`}
                            >
                                {size}
                            </button>
                        ))}
                    </div>
                </div>

            </div>{/* end controls-body */}

            {/* ── Footer ── */}
            <div className="controls-footer">
                <div className="price-row">
                    <div className="price-block">
                        <div className="price-main">$29.99</div>
                        <div className="price-sub">per shirt · excl. tax</div>
                    </div>
                    <div className="qty-selector">
                        <button
                            onClick={() => updateState({ quantity: Math.max(1, state.quantity - 1) })}
                            className="qty-btn"
                        >
                            −
                        </button>
                        <span className="qty-value">{state.quantity}</span>
                        <button
                            onClick={() => updateState({ quantity: state.quantity + 1 })}
                            className="qty-btn"
                        >
                            +
                        </button>
                    </div>
                </div>

                <div className="shipping-row">
                    <Truck size={13} />
                    Free worldwide shipping
                </div>

                <div className="action-buttons">
                    <button onClick={onDownload} className="btn-secondary" title="Download preview">
                        <Download size={18} />
                    </button>
                    <button className="btn-cta">
                        <ShoppingCart size={16} />
                        Add to Cart
                    </button>
                </div>

                <div className="trust-badges">
                    <div className="trust-badge">
                        <Shield />
                        Secure checkout
                    </div>
                    <div className="trust-badge">
                        <Star />
                        Premium quality
                    </div>
                </div>
            </div>

        </div>
    );
};

export default DesignControls;