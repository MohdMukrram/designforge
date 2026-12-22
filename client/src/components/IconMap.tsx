import {
  Globe, Smartphone, ShieldCheck, Compass, Zap, GitFork, Network, ArrowLeftRight,
  Box, Boxes, Lock, CreditCard, Bell, Search, Cpu, Clock,
  Database, Layers, Table2, HardDrive, Flame, FileSearch,
  Workflow, Mail, ListOrdered, Radio,
  Archive, FolderOpen, Server,
  Container, Hexagon, Activity, ScrollText, Gauge, ShieldAlert,
  Award, BookOpen, Blocks, Mic, LucideProps,
} from 'lucide-react';
import React from 'react';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  Globe, Smartphone, ShieldCheck, Compass, Zap, GitFork, Network, ArrowLeftRight,
  Box, Boxes, Lock, CreditCard, Bell, Search, Cpu, Clock,
  Database, Layers, Table2, HardDrive, Flame, FileSearch,
  Workflow, Mail, ListOrdered, Radio,
  Archive, FolderOpen, Server,
  Container, Hexagon, Activity, ScrollText, Gauge, ShieldAlert,
  Award, BookOpen, Blocks, Mic,
};

export function DynamicIcon({ name, className = 'w-4 h-4', style }: { name?: string; className?: string; style?: React.CSSProperties }) {
  const Icon = (name && ICON_MAP[name]) || Box;
  return <Icon className={className} style={style} />;
}
