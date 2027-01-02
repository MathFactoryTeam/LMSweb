// 백엔드(Spring) 응답 형태와 1:1로 맞춘 타입. 날짜는 "2026-11-27T18:00:00" 형식의 한국 시간 문자열이다.

export type Role = "STUDENT" | "TEACHER" | "ADMIN";

export interface Member {
  id: number;
  loginId: string;
  name: string;
  role: Role;
  /** 선생님이 초기화한 비밀번호를 아직 쓰고 있다 */
  passwordReset?: boolean;
}

export interface Classroom {
  id: number;
  name: string;
  teacherId: number;
  teacherName: string;
}

export interface PublicClassroom {
  id: number;
  name: string;
  teacherName: string;
}

export type SubmissionType = "PHOTO" | "OMR";

export interface HomeworkSummary {
  id: number;
  classroomId: number;
  classroomName: string;
  title: string;
  submissionType: SubmissionType;
  maxPhotos: number;
  publishAt: string;
  dueAt: string;
  allowLate: boolean;
}

export interface HomeworkDetail {
  id: number;
  classroomId: number;
  title: string;
  description: string | null;
  submissionType: SubmissionType;
  maxPhotos: number;
  publishAt: string;
  dueAt: string;
  allowLate: boolean;
}

/** 화면 표시용 제출 상태 */
export type MyStatus = "NOT_SUBMITTED" | "SUBMITTED" | "REVIEWED" | "GRADING" | "GRADED";

export interface UpcomingHomework {
  homework: HomeworkSummary;
  myStatus: MyStatus;
}

export interface Dashboard {
  me: Member;
  unreadNotificationCount: number;
  upcomingHomeworks: UpcomingHomework[] | null;
  classrooms: Classroom[] | null;
  pendingSignupCount: number | null;
}

export interface UploadTarget {
  fileId: number;
  uploadUrl: string;
  method: string;
  headers: Record<string, string>;
  expiresAt: string;
}

export interface UploadUrlsResponse {
  submissionId: number;
  uploads: UploadTarget[];
}

export interface FileView {
  fileId: number;
  viewUrl: string;
  contentType: string;
  sizeBytes: number | null;
}

export interface FeedbackView {
  teacherName: string;
  content: string;
  score: number | null;
  updatedAt: string;
}

export interface SubmissionView {
  submissionId: number;
  homeworkId: number;
  studentId: number;
  studentName: string;
  status: MyStatus;
  submittedAt: string | null;
  late: boolean;
  files: FileView[];
  feedback: FeedbackView | null;
  rejectedFileIds: number[];
}

export interface SubmissionRow {
  studentId: number;
  studentName: string;
  submissionId: number | null;
  status: MyStatus;
  submittedAt: string | null;
  late: boolean;
  photoCount: number;
  score: number | null;
}

/** 숙제 질문, 일반 질문, 고민사항 */
export type QuestionCategory = "HOMEWORK" | "GENERAL" | "CONCERN";
export type QuestionStatus = "OPEN" | "ANSWERED";

export interface QuestionSummary {
  id: number;
  title: string;
  category: QuestionCategory;
  status: QuestionStatus;
  studentId: number;
  studentName: string;
  homeworkId: number | null;
  /** 강의를 보다가 올린 질문이면 강의 ID, 영상 시점(초)은 없을 수도 있다 */
  lectureId: number | null;
  videoSeconds: number | null;
  createdAt: string;
  /** 학생이 아직 확인하지 않은 답변 수 */
  unseenAnswerCount: number;
}

export interface AnswerView {
  id: number;
  teacherName: string;
  content: string;
  createdAt: string;
  /** 학생이 처음 확인한 시각 */
  seenAt: string | null;
  /** false 이고 seenAt 도 없으면 확인 기록이 생기기 전의 옛 답변이라 알 수 없다 */
  seenTracked: boolean;
}

export interface QuestionDetail {
  id: number;
  classroomId: number;
  homeworkId: number | null;
  lectureId: number | null;
  lectureTitle: string | null;
  videoSeconds: number | null;
  studentId: number;
  studentName: string;
  title: string;
  content: string;
  category: QuestionCategory;
  status: QuestionStatus;
  createdAt: string;
  answers: AnswerView[];
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type NotificationType =
  | "SUBMISSION_RECEIVED"
  | "QUESTION_CREATED"
  | "FEEDBACK_CREATED"
  | "ANSWER_CREATED"
  | "SIGNUP_REQUESTED";

export type TargetType = "SUBMISSION" | "QUESTION" | "SIGNUP_REQUEST";

export interface NotificationView {
  id: number;
  type: NotificationType;
  targetType: TargetType | null;
  targetId: number | null;
  message: string;
  read: boolean;
  createdAt: string;
}

/** 선생님 휴대폰 알림 설정. publicKey 는 기기를 등록할 때 쓰는 서버 공개 키 */
export interface PushSettings {
  publicKey: string;
  questionOn: boolean;
  submissionOn: boolean;
  signupOn: boolean;
  showDetail: boolean;
}

export interface SignupRequestView {
  id: number;
  loginId: string;
  name: string;
  phone: string | null;
  classroomId: number;
  classroomName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: string;
}

export interface EnrollResult {
  enrolledCount: number;
  alreadyEnrolled: string[];
  notFound: string[];
}

export interface ChatUsage {
  used: number;
  limit: number;
}

/** 내 정보. 선생님 메모는 들어 있지 않다 */
export interface Profile {
  loginId: string;
  name: string;
  role: Role;
  phone: string | null;
}

/** 선생님이 보는 반 학생 한 줄 */
export interface StudentRow {
  id: number;
  loginId: string;
  name: string;
  phone: string | null;
}

/** 선생님 전용 메모. 학생은 볼 수 없다 */
export interface StudentNote {
  parentPhone: string | null;
  memo: string | null;
  updatedAt: string | null;
}

export interface StudentDetail {
  id: number;
  loginId: string;
  name: string;
  phone: string | null;
  classroomNames: string[];
  guardianConsentAt: string | null;
  note: StudentNote;
}

/** 반에 올린 유튜브 강의 */
export interface Lecture {
  id: number;
  classroomId: number;
  classroomName: string;
  title: string;
  videoId: string;
  description: string | null;
  /** true 면 반 학생 모두, false 면 studentIds 학생만 (studentIds 는 선생님에게만 온다) */
  targetAll: boolean;
  studentIds: number[];
  /** 타임라인: 영상 seconds 초부터 title */
  chapters: Chapter[];
  createdAt: string;
}

/** 선생님만 본다. lastPlayedAt 이 null 이면 아직 재생하지 않은 학생 */
export interface LectureWatchRow {
  studentId: number;
  studentName: string;
  leaveCount: number;
  /** 강의 화면을 보고 있던 시간(초). 영상을 멈춰 둔 시간도 들어간다 */
  staySeconds: number;
  lastPlayedAt: string | null;
  lastLeftAt: string | null;
}

export interface Chapter {
  seconds: number;
  title: string;
}

/** 반에 넣을 학생 고르기 한 줄. myClassroomNames: 이 선생님의 다른 반 중 이미 다니는 반 */
export interface CandidateRow {
  id: number;
  loginId: string;
  name: string;
  myClassroomNames: string[];
}

export interface CandidatePage {
  items: CandidateRow[];
  hasMore: boolean;
}

/** 관리자: 선생님 목록 한 줄 */
export interface TeacherRow {
  id: number;
  loginId: string;
  name: string;
  email: string | null;
  createdAt: string;
}

/** 관리자: 학생 기록 말소 화면 */
export interface AdminStudentRow {
  id: number;
  loginId: string;
  name: string;
  createdAt: string;
  classroomNames: string[];
}

export interface AdminStudentPage {
  items: AdminStudentRow[];
  hasMore: boolean;
}

export interface ErasureResult {
  submissions: number;
  photos: number;
  questions: number;
  notifications: number;
}
