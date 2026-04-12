'use client';

import React, { useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import DesignControls from '@/components/DesignControls';
import { generateTShirtDesign, generateCreativePrompt, enhancePrompt } from '@/services/geminiService';
import { DesignState, Theme, ShirtSize, SleeveLength, FabricType, DesignPlacement, DEFAULT_SHIRT_COLOR } from '@/types';

// Dynamic import for Three.js component (avoid SSR issues)
const ThreeViewer = dynamic(
    () => import('@/components/ThreeViewer').then((mod) => mod.default),
    {
        ssr: false,
        loading: () => (
            <div className="viewer-loading">
                <span>Loading 3D Viewer…</span>
            </div>
        )
    }
);

export default function HomePage() {
    const [designState, setDesignState] = useState<DesignState>({
        theme: Theme.CYBERPUNK,
        prompt: '',
        generatedImageBase64: null,
        uploadedImage: false,
        isGenerating: false,
        shirtColor: DEFAULT_SHIRT_COLOR,
        size: ShirtSize.L,
        sleeveLength: SleeveLength.SHORT,
        fabric: FabricType.COTTON,
        quantity: 1,
        designPlacement: DesignPlacement.FULL,
    });

    const [error, setError] = useState<string | null>(null);
    const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
    const [isEnhancing, setIsEnhancing] = useState(false);

    const captureScreenshotRef = useRef<(() => string | null) | null>(null);

    const updateState = (updates: Partial<DesignState>) => {
        setDesignState(prev => ({ ...prev, ...updates }));
        if (error) setError(null);
    };


    const handleAutoDescription = async () => {
        setIsGeneratingDescription(true);
        setError(null);
        try {
            const creativePrompt = await generateCreativePrompt(designState.theme);
            updateState({ prompt: creativePrompt });
        } catch (err: any) {
            console.error(err);
            setError('Failed to generate description via AI.');
        } finally {
            setIsGeneratingDescription(false);
        }
    };

    const handleEnhancePrompt = async () => {
        if (!designState.prompt.trim()) return;
        setIsEnhancing(true);
        setError(null);
        try {
            const enhanced = await enhancePrompt(designState.prompt, designState.theme);
            updateState({ prompt: enhanced });
        } catch (err: any) {
            console.error(err);
            setError('Failed to enhance prompt.');
        } finally {
            setIsEnhancing(false);
        }
    };

    const handleGenerateArt = async () => {
        if (!designState.prompt) return;
        updateState({ isGenerating: true });
        setError(null);
        try {
            const imageBase64 = await generateTShirtDesign(designState.theme, designState.prompt, designState.shirtColor);
            updateState({ generatedImageBase64: imageBase64, uploadedImage: false, isGenerating: false });
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'Failed to generate design. Please try again.');
            updateState({ isGenerating: false });
        }
    };

    const handleUploadImage = (imageData: string | null) => {
        if (imageData) {
            updateState({ generatedImageBase64: imageData, uploadedImage: true });
        } else {
            updateState({ generatedImageBase64: null, uploadedImage: false });
        }
    };

    const handleDownload = () => {
        if (captureScreenshotRef.current) {
            const dataUrl = captureScreenshotRef.current();
            if (dataUrl) {
                const link = document.createElement('a');
                link.href = dataUrl;
                link.download = `creatorlab-${designState.theme.toLowerCase()}-design.png`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
        }
    };

    return (
        <div className="app-container">

            {/* ── Header ── */}
            <header className="header">
                <div className="header-content">
                    <div className="logo">
                        <img src="/logo.png" alt="Aiorra" className="logo-image" />
                        <div className="logo-divider" />
                        <span className="logo-text">CreatorLab</span>
                        <span className="logo-badge">Beta</span>
                    </div>

                    <div className="header-actions">
                        <a href="https://aiorra.com" className="header-pill" target="_blank" rel="noopener noreferrer">
                            ← Back to Aiorra
                        </a>
                    </div>
                </div>
            </header>

            {/* ── Hero strip ── */}
            <div className="hero-strip">
                <div className="hero-strip-inner">
                    <span className="hero-tag">New Drop</span>
                    <div className="hero-sep" />
                    <span className="hero-title">Design your own shirt with AI — powered by Aiorra</span>
                    <div className="hero-sep" />
                    <span className="hero-tag">Free Shipping Worldwide</span>
                </div>
            </div>

            {/* ── Main Grid ── */}
            <main className="main-wrapper">

                {/* Left: 3D Viewer + info cards */}
                <div className="viewer-column">
                    <div className="viewer-card">
                        <div className="viewer-label-bar">
                            <span className="viewer-label">3D Preview</span>
                            <div className="viewer-live-dot">
                                <div className="live-dot" />
                                Live
                            </div>
                        </div>
                        <div className="viewer-wrapper">
                            <ThreeViewer
                                shirtColor={designState.shirtColor}
                                designTexture={designState.generatedImageBase64}
                                sleeveLength={designState.sleeveLength}
                                fabricType={designState.fabric}
                                designPlacement={designState.designPlacement}
                                onMount={(captureFunc) => {
                                    captureScreenshotRef.current = captureFunc;
                                }}
                            />
                            <div className="viewer-hint">
                                <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5" />
                                </svg>
                                Drag to rotate · Scroll to zoom
                            </div>
                        </div>
                    </div>

                    {/* Info cards */}
                    <div className="info-cards">
                        <div className="info-card">
                            <div className="info-card-value">AI</div>
                            <div className="info-card-label">Powered</div>
                        </div>
                        <div className="info-card">
                            <div className="info-card-value">3D</div>
                            <div className="info-card-label">Live Preview</div>
                        </div>
                        <div className="info-card">
                            <div className="info-card-value">∞</div>
                            <div className="info-card-label">Designs</div>
                        </div>
                    </div>
                </div>

                {/* Right: Controls */}
                <DesignControls
                    state={designState}
                    updateState={updateState}
                    onGenerateArt={handleGenerateArt}
                    onGenerateDescription={handleAutoDescription}
                    onEnhancePrompt={handleEnhancePrompt}
                    onDownload={handleDownload}
                    onUploadImage={handleUploadImage}
                    isGeneratingDescription={isGeneratingDescription}
                    isEnhancing={isEnhancing}
                    error={error}
                />
            </main>
        </div>
    );
}
