import React from 'react';

export enum Step {
  IDEA = 'IDEA',
  SYNOPSIS = 'SYNOPSIS',
  SCRIPT = 'SCRIPT',
  SEEDANCE = 'SEEDANCE',
  STORYBOARD = 'STORYBOARD',
  LIGHTING = 'LIGHTING',
  SOUND = 'SOUND',
}

export interface ReferenceImage {
  data: string;
  mimeType: string;
  preview: string;
}

export interface SeedanceShot {
  time: string;
  shotType: string;
  visualDescription: string;
  aiPrompt: string;
  cameraMovement: string;
  soundEffects: string;
}

export interface ProjectState {
  idea: string;
  synopsis: string;
  characterDescriptions: string;
  shotDescriptions: string[];
  sketches: string[];
  script: string;
  seedanceScript: SeedanceShot[]; // Changed from string to structured array
  storyboardImages: string[];
  referenceImages: ReferenceImage[];
  lightingGuide: { image: string; analysis: string };
  lutStyles: string[];
  soundDesign: string;
  voiceOverSample: string | null;
}

export interface StepProps {
  isActive: boolean;
  isCompleted: boolean;
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}