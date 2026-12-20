import React from 'react';
import {
  CircleHelp, FolderClosed, Eye, Shuffle, Activity, Gift, Scale, WandSparkles, History, Users,
  Settings, Upload, Sparkles, Clock, Printer, Copy, Save, RefreshCw, Check, ChevronDown, LogOut,
  Crown, Sun, Moon, Play, Target, KeyRound, Lock, Trash2, FileText, ArrowRight, ShieldCheck,
  UserPlus, LogIn, Hourglass, X, Pause, CircleCheck, CircleX, ScrollText, Mail, User, Info,
  TriangleAlert, Image as ImageIcon, School, Video, ChartColumn, MessageCircle, PenLine, Camera, Timer, Trophy, FileType, Cpu, Palette, GraduationCap, BookOpen, EyeOff, Globe, FolderOpen, Download, ChevronLeft, ChevronRight, Maximize, Minimize,
 RotateCw, Terminal, Radio, Presentation, Gamepad2, Award, MonitorPlay, FileCode2 } from 'lucide-react';

/** Single icon registry: the whole app refers to icons by name, never by emoji. */
export const ICONS = {
  help: CircleHelp, mystery: FolderClosed, anticipation: Eye, contradict: Shuffle,
  kinesthetic: Activity, surprise: Gift, debate: Scale,
  create: WandSparkles, history: History, users: Users, settings: Settings, upload: Upload,
  sparkles: Sparkles, clock: Clock, print: Printer, copy: Copy, save: Save, refresh: RefreshCw,
  check: Check, chevron: ChevronDown, logout: LogOut, crown: Crown, sun: Sun, moon: Moon,
  play: Play, target: Target, key: KeyRound, lock: Lock, trash: Trash2, file: FileText,
  back: ArrowRight, shield: ShieldCheck, userPlus: UserPlus, login: LogIn, hourglass: Hourglass,
  close: X, pause: Pause, ok: CircleCheck, fail: CircleX, log: ScrollText, mail: Mail, user: User,
  info: Info, warn: TriangleAlert, image: ImageIcon, pdf: FileType, cpu: Cpu, palette: Palette,
  school: School, video: Video, chart: ChartColumn, chat: MessageCircle, pen: PenLine, camera: Camera, timer: Timer, trophy: Trophy,
  grad: GraduationCap, presentation: Presentation, games: Gamepad2, award: Award, screen: MonitorPlay, book: BookOpen, eye: Eye, eyeoff: EyeOff, globe: Globe, folderOpen: FolderOpen, download: Download, left: ChevronLeft, right: ChevronRight, maximize: Maximize, minimize: Minimize, rotate: RotateCw, prompt: Terminal, live: Radio, fileCode: FileCode2,
};

export default function Icon({ name, size = 20, strokeWidth = 1.8, className = '', ...rest }) {
  const C = ICONS[name];
  if (!C) { if (import.meta.env?.DEV) console.warn('Unknown icon', name); return null; }
  return <C className={'ic ' + className} size={size} strokeWidth={strokeWidth} aria-hidden="true" {...rest} />;
}
