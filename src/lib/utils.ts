import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLatency(ms: number): string {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(1)}s`;
  }
  return `${ms}ms`;
}

export function formatRPS(rps: number): string {
  if (rps >= 1000) {
    return `${(rps / 1000).toFixed(1)}k`;
  }
  return rps.toString();
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function getSeverityColor(severity: string): { bg: string; border: string; text: string; dot: string } {
  switch (severity) {
    case 'SEV-1':
    case 'CRITICAL':
      return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626', dot: '#DC2626' };
    case 'SEV-2':
    case 'WARNING':
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#D97706', dot: '#D97706' };
    case 'SEV-3':
    case 'INFO':
      return { bg: '#EFF6FF', border: '#BFDBFE', text: '#2563EB', dot: '#2563EB' };
    default:
      return { bg: '#F9FAFB', border: '#E4E4E7', text: '#3F3F46', dot: '#3F3F46' };
  }
}

export function getMemoryTypeColor(type: string): { bg: string; border: string; text: string } {
  switch (type) {
    case 'world':
      return { bg: '#F0FDF4', border: '#A7F3D0', text: '#059669' };
    case 'experience':
      return { bg: '#EFF6FF', border: '#BFDBFE', text: '#2563EB' };
    case 'observation':
      return { bg: '#FAF5FF', border: '#F5D0FE', text: '#9333EA' };
    default:
      return { bg: '#F9FAFB', border: '#E4E4E7', text: '#3F3F46' };
  }
}

export function getTEMPRChannelColor(channel: string): string {
  switch (channel) {
    case 'semantic':
      return '#2563EB';
    case 'keyword':
      return '#059669';
    case 'graph':
      return '#9333EA';
    case 'temporal':
      return '#D97706';
    default:
      return '#3F3F46';
  }
}