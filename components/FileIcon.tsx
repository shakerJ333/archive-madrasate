
import React from 'react';
import { FileType } from '../types';

interface FileIconProps {
  type: FileType;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const FileIcon: React.FC<FileIconProps> = ({ type, className = "w-8 h-8" }) => {
  const getTheme = () => {
    // All document types now share the vibrant red gradient logic to match the PDF style
    const sharedBg = "from-[#ff3d00] via-[#ff1744] to-[#d50000]";
    const sharedShadow = "shadow-red-500/30";
    const sharedHoverShadow = "group-hover:shadow-red-600/50";
    const sharedGlow = "bg-red-400/20";

    switch (type) {
      case FileType.PDF: 
        return {
          bg: sharedBg,
          shadow: sharedShadow,
          hoverShadow: sharedHoverShadow,
          label: "PDF",
          accent: "text-red-600",
          glow: sharedGlow
        };
      case FileType.WORD: 
        return {
          bg: sharedBg,
          shadow: sharedShadow,
          hoverShadow: sharedHoverShadow,
          label: "DOCX",
          accent: "text-red-700",
          glow: sharedGlow
        };
      case FileType.EXCEL: 
        return {
          bg: sharedBg,
          shadow: sharedShadow,
          hoverShadow: sharedHoverShadow,
          label: "XLSX",
          accent: "text-red-800",
          glow: sharedGlow
        };
      default: 
        return {
          bg: "from-slate-500 via-slate-600 to-slate-800",
          shadow: "shadow-slate-500/30",
          hoverShadow: "group-hover:shadow-slate-500/40",
          label: "FILE",
          accent: "text-slate-600",
          glow: "bg-slate-400/10"
        };
    }
  };

  const theme = getTheme();

  const renderIconContent = () => {
    const iconScale = "w-10/12 h-10/12";
    const baseShape = (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </>
    );

    switch (type) {
      case FileType.PDF:
        return (
          <svg className={`${iconScale} text-white drop-shadow-lg`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {baseShape}
            <path d="M9 15h6" opacity="0.8" />
            <path d="M9 11h6" opacity="0.8" />
          </svg>
        );
      case FileType.WORD:
        return (
          <svg className={`${iconScale} text-white drop-shadow-lg`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {baseShape}
            <path d="M9 13l1.5 4.5 1.5-4.5 1.5 4.5 1.5-4.5" strokeWidth="2" />
          </svg>
        );
      case FileType.EXCEL:
        return (
          <svg className={`${iconScale} text-white drop-shadow-lg`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {baseShape}
            <path d="M9 12l6 6m0-6l-6 6" strokeWidth="2.5" />
          </svg>
        );
      default:
        return (
          <svg className={`${iconScale} text-white`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
            <polyline points="13 2 13 9 20 9" />
          </svg>
        );
    }
  };

  return (
    <div className={`${className} relative flex items-center justify-center bg-gradient-to-br ${theme.bg} rounded-2xl ${theme.shadow} ${theme.hoverShadow} shadow-xl transition-all duration-500 ease-out group-hover:scale-105 group-hover:-translate-y-1 group-active:scale-95 border border-white/20 overflow-visible`}>
      
      {/* 1. Glossy Top Highlight Overlay */}
      <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none z-10">
        <div className="absolute top-0 left-0 w-[160%] h-1/2 bg-gradient-to-br from-white/40 via-white/5 to-transparent -rotate-15 -translate-x-6 -translate-y-4 blur-[1px]" />
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-white/15 to-transparent" />
      </div>

      {/* 2. Silhouette Pattern Overlay */}
      <div className="absolute inset-0 opacity-[0.1] pointer-events-none overflow-hidden rounded-2xl mix-blend-overlay">
         <div className="absolute top-0 left-0 w-full h-full transform rotate-12 scale-[1.5] bg-[radial-gradient(circle,white_1.2px,transparent_1.2px)] bg-[size:8px_8px]"></div>
      </div>

      {/* 3. Dynamic Outer Glow (Visible on Hover) */}
      <div className={`absolute inset-0 ${theme.glow} rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 -z-10`} />

      {/* Main Icon Graphics */}
      <div className="relative z-20 flex items-center justify-center w-full h-full transform transition-transform duration-500 group-hover:scale-110">
        {renderIconContent()}
      </div>
      
      {/* Bottom label badge */}
      <div className="absolute -bottom-1 -right-1 bg-white px-2.5 py-1 rounded-lg shadow-lg border border-slate-100 flex items-center justify-center z-30 transition-transform duration-300 group-hover:scale-110 group-hover:-translate-x-1 group-hover:-translate-y-0.5">
        <span className={`text-[9px] font-black tracking-tighter ${theme.accent} leading-none`}>
          {theme.label}
        </span>
      </div>

      {/* Internal depth and reflection */}
      <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-black/15 to-transparent pointer-events-none rounded-b-2xl mix-blend-multiply" />
      <div className="absolute inset-0 rounded-2xl border border-white/5 pointer-events-none z-40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]" />
    </div>
  );
};

export default FileIcon;
