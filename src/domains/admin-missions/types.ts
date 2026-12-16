export type MissionCategory = 'SCAN' | 'VOCABULARY' | 'FLASHCARD' | 'SRS' | 'QUIZ' | 'PRONUNCIATION' | 'RETENTION' | 'SHOP';
export type MissionTrigger = 'QUIZ_COMPLETED' | 'LEARNING_ACTIVITY_RECORDED' | 'TOPIC_ITEM_CREATED' | 'SHOP_ITEM_PURCHASED' | 'BOOSTER_USED' | 'SRS_REVIEW_COMPLETED' | 'SCAN_WORD_SAVED' | 'PRONUNCIATION_PRACTICED';
export type MissionEligibility = 'NONE' | 'HAS_IDLE_XP_BOOSTER' | 'HAS_PURCHASABLE_ITEM' | 'HAS_STUDY_CARDS_FOR_TARGET';
export interface MissionContent {
  name: string;
  description: string;
  /** English copy for learners who chose English; null (or absent on an older server) shows the Vietnamese. */
  nameEn?: string | null;
  descriptionEn?: string | null;
  category: MissionCategory;
  triggerEvent: MissionTrigger;
  minQuizAccuracyPercent: number | null;
  quizRequestedCount: 5 | 10 | 20 | null;
  targetValue: number;
  rewardCoin: number;
  rewardXp: number;
  rewardItemCode: string | null;
  rewardItemFallbackCoin: number | null;
  weight: number;
  eligibilityRule: MissionEligibility;
}
export interface MissionTemplate extends MissionContent {
  id: number;
  code: string;
  isActive: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}
export type CreateMission = MissionContent & { code: string };
export type SaveMission = Partial<MissionContent> & { version: number };
export type ActivateMission = { version: number; isActive: boolean };
export type MissionForm = Omit<CreateMission, 'nameEn' | 'descriptionEn' | 'targetValue' | 'rewardCoin' | 'rewardXp' | 'weight' | 'minQuizAccuracyPercent' | 'quizRequestedCount' | 'rewardItemFallbackCoin'> & {
  nameEn: string; descriptionEn: string; targetValue: string; rewardCoin: string; rewardXp: string; weight: string;
  minQuizAccuracyPercent: string; quizRequestedCount: string; rewardItemFallbackCoin: string;
};
