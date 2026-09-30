import {
  Component,
  ElementRef,
  ViewChild,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  NgZone
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';

import Swal from 'sweetalert2';

import { environment } from '../../environments/environment.service';
import { firstValueFrom } from 'rxjs';


@Component({
  selector: 'app-jd-assessment',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './jd-assessment.component.html',
  styleUrl: './jd-assessment.component.css'
})
export class JdAssessmentComponent implements OnInit, OnDestroy {

  // ============================================================
  // VIEW
  // ============================================================

  @ViewChild('video', { static: false })
  videoRef!: ElementRef<HTMLVideoElement>;

  private _videoRef!: ElementRef<HTMLVideoElement>;

  @ViewChild('video', { static: false })
  set videoContent(content: ElementRef<HTMLVideoElement>) {

    if (!content) {
      return;
    }

    this._videoRef = content;

    // If camera stream was initialized before the
    // video element existed, attach it immediately.
    if (this.videoStream) {
      this._videoRef.nativeElement.srcObject = this.videoStream;
    }
  }

  private proctoringCanvas: HTMLCanvasElement | null = null;

  

  // ============================================================
  // ASSESSMENT STATE
  // ============================================================

  /**
   * Screens:
   *
   * precheck
   *   ↓
   * assessment
   *   ↓
   * evaluating
   *   ↓
   * result
   */
  currentScreen:
    | 'precheck'
    | 'assessment'
    | 'evaluating'
    | 'result' = 'precheck';

  assessmentStarted = false;
  assessmentCompleted = false;

  isInterviewFinishing = false;
  isEvaluatingResult = false;

  // ============================================================
  // PERIODIC SPEECH-TO-TEXT UPDATE
  // ============================================================

private transcriptUpdateInterval: any = null;

private readonly TRANSCRIPT_UPDATE_INTERVAL_MS = 5000;

// Finalized speech for the current question
private finalTranscript = '';

// Latest partial/live transcript
private liveTranscript = '';

// AssemblyAI turn tracking
private currentTurnOrder: number | null = null;
private lastFinalTurnOrder: number | null = null;


  // ============================================================
  // JD ASSESSMENT DATA
  // ============================================================

  candidateId!: number;

  candidateName = '';
  candidateEmail = '';

  assessmentId: string | number | null = null;

  jobDescriptionId: string | number | null = null;

  jobDescription: any = null;

  assessmentDetails: any = null;

  assessmentQuestions: any[] = [];

  currentQuestion: any = null;

  currentQuestionIndex = 0;

  currentQuestionText = '';

  totalQuestions = 0;

  isMovingToNextQuestion = false;


  // ============================================================
  // ANSWER / TRANSCRIPT
  // ============================================================

  answer = '';

  @ViewChild('transcriptBox')
transcriptBox!: ElementRef<HTMLDivElement>;

  candidateStartedSpeaking = false;

  questionSkippedDueToSilence = false;

  isGradingPrevious = false;

  preCheckSpeechSocketActive = false;


  // ============================================================
  // MEDIA STREAMS
  // ============================================================

  videoStream: MediaStream | null = null;

  audioStream: MediaStream | null = null;

  combinedStream: MediaStream | null = null;


  // ============================================================
  // RECORDING
  // ============================================================

  videoRecorder: MediaRecorder | null = null;

  fullVideo: Blob[] = [];


  // ============================================================
  // AUDIO
  // ============================================================

  audioContext!: AudioContext;

  analyser!: AnalyserNode;

  audioLevel = 0;

  audioMeterAnimationId: number | null = null;

  streamSource!: MediaStreamAudioSourceNode;

  streamProcessor!: ScriptProcessorNode;

  streamGain!: GainNode;


  // ============================================================
  // SPEECH / VOICE
  // ============================================================

  speechRecognitionInstance: any = null;

  isOkListenerActive = false;

  okDetected = false;

  isStoppingSpeechDetection = false;
  /**
   * true while browser TTS is speaking the question.
   *
   * WebSocket transcripts are ignored during this period.
   */
  isSpeaking = false;


  // ============================================================
  // WEBSOCKET
  // ============================================================

  socket: WebSocket | null = null;

  preCheckSpeechSocket: WebSocket | null = null;

  isSocketReady = false;


  // ============================================================
  // PRE-CHECK
  // ============================================================

  faceStatus:
    | 'idle'
    | 'checking'
    | 'success'
    | 'error' = 'idle';

  faceError = '';

  preCheckInterval: any = null;

  preCheckComplete = false;


  // ============================================================
  // TIMER
  // ============================================================

  timeLeft = 50;

  interval: any = null;

  questionStartTime = 0;

  questionEndTime = 0;

  silenceTimer: any = null;


  // ============================================================
  // RESULT
  // ============================================================

  finalResponse: any = null;

  emotionAnalysis: any = null;

  finalMarks = 0;

  overallMarks = 0;

  percentageScore = 0;

  attemptedQuestions = 0;

  assignedQuestions = 0;

  completedJobDescription = '';

  scheduleId!: number;

  finalStrengths: string[] = [];

  finalImprovements: string[] = [];

  finalSummary = '';

  // ============================================================
// QUESTION GENERATION
// ============================================================

isGeneratingQuestions = false;

questionGenerationError = '';

questionsLoaded = false;

// ============================================================
// JD ASSESSMENT ATTEMPT
// ============================================================

attemptId: number | null = null;
attemptNo: number | null = null;

isStartingAssessment = false;
startAssessmentError = '';

// ============================================================
// AI PROCTORING
// ============================================================

proctoringPrecheckPassed = false;

proctoringPrecheckRunning = false;

proctoringPrecheckMessage =
  'Checking camera environment...';

proctoringPrecheckChecks: any = {
  face_detected: false,
  single_face: false,
  face_size_ok: false,
  looking_at_camera: false,
  no_phone: false,
  no_extra_person: false
};

proctoringPrecheckAnalysis: any = null;

proctoringPrecheckAlerts: string[] = [];

proctoringPrecheckHasWarnings = false;

proctoringPrecheckInterval: any = null;

proctoringFrameInterval: any = null;

proctoringRequestInProgress = false;

proctoringLiveActive = false;

// ------------------------------------------------------------
// LIVE PROCTORING
// ------------------------------------------------------------

proctoringAlerts: any[] = [];

proctoringSeverity:
  | 'NORMAL'
  | 'WARNING'
  | 'HIGH' = 'NORMAL';

lastProctoringResult: any = null;

// ------------------------------------------------------------
// VIOLATION TRACKING
// ------------------------------------------------------------

private proctoringViolationState: {
  [key: string]: {
    firstSeen: number;
    lastSeen: number;
    alerted: boolean;
  };
} = {};

// How long a condition must persist before it becomes
// a real alert.
private readonly PROCTORING_VIOLATION_DURATION = 3000;

// API frame frequency
private readonly PROCTORING_INTERVAL_MS = 2000;

// Pre-check frequency
private readonly PROCTORING_PRECHECK_INTERVAL_MS = 1500;


  // ============================================================
  // CONSTRUCTOR
  // ============================================================

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute,
    public router: Router,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}


  // ============================================================
  // LIFECYCLE
  // ============================================================

  ngOnInit(): void {
    console.log('🚀 JD Assessment Component Initialized');

    const emailParam =
      this.route.snapshot.queryParamMap.get('email');

    const scheduleIdParam =
      this.route.snapshot.paramMap.get('scheduleId');

    console.log('📧 Candidate Email:', emailParam);
    console.log('📅 Schedule ID:', scheduleIdParam);

    if (!emailParam || !emailParam.trim()) {
      Swal.fire({
        icon: 'error',
        title: 'Candidate information missing',
        text: 'Please log in again.',
        allowOutsideClick: false
      });

      return;
    }

    const parsedScheduleId = Number(scheduleIdParam);

    if (!scheduleIdParam || !Number.isInteger(parsedScheduleId) || parsedScheduleId <= 0) {
      Swal.fire({
        icon: 'error',
        title: 'Assessment unavailable',
        text: 'Valid schedule information is missing.',
        allowOutsideClick: false
      });

      return;
    }

    this.candidateEmail = emailParam.trim();
    this.scheduleId = parsedScheduleId;

    console.log('✅ Candidate Email:', this.candidateEmail);
    console.log('✅ Schedule ID:', this.scheduleId);

    this.initPreCheck();
  }


  ngOnDestroy(): void {

    console.log('🧹 Destroying JD Assessment Component');

    this.stopAllStreams();
  }

  private startAssessmentApi(): Promise<any> {

    const url =
      `${environment.apiBaseUrl}/jd/assessment/start`;

    const payload = {
      email: this.candidateEmail,
      schedule_id: this.scheduleId
    };

    console.log(
      '📤 Starting JD assessment:',
      payload
    );

    return firstValueFrom(
      this.http.post<any>(
        url,
        payload
      )
    );
  }

  // ============================================================
  // PRE-CHECK
  // ============================================================

// ============================================================
// PRE-CHECK
// ============================================================

async initPreCheck(): Promise<void> {

  try {

    console.log(
      '🎥 Initializing pre-check camera/microphone...'
    );

    // --------------------------------------------------------
    // STOP OLD SPEECH RECOGNITION
    // --------------------------------------------------------

    this.stopSpeechDetection();

    // --------------------------------------------------------
    // STOP OLD PROCTORING
    // --------------------------------------------------------

    this.stopProctoringPrecheck();

    // --------------------------------------------------------
    // RESET STATE
    // --------------------------------------------------------

    this.okDetected = false;

    this.isOkListenerActive = false;

    this.preCheckSpeechSocketActive = false;

    this.preCheckComplete = false;

    this.proctoringPrecheckPassed =
      false;

    this.proctoringPrecheckMessage =
      'Checking camera environment...';

    this.proctoringPrecheckChecks = {
      face_detected: false,
      single_face: false,
      face_size_ok: false,
      looking_at_camera: false,
      no_phone: false,
      no_extra_person: false
    };

    this.proctoringPrecheckAlerts = [];

    this.proctoringPrecheckHasWarnings = false;

    // --------------------------------------------------------
    // GET CAMERA + MICROPHONE
    // --------------------------------------------------------

    this.combinedStream =
      await navigator.mediaDevices.getUserMedia({

        video: {
          width: {
            ideal: 1280
          },
          height: {
            ideal: 720
          }
        },

        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1
        }

      });

    // --------------------------------------------------------
    // KEEP SAME STREAM
    // --------------------------------------------------------

    this.videoStream =
      this.combinedStream;

    this.audioStream =
      this.combinedStream;

    // --------------------------------------------------------
    // CAMERA
    // --------------------------------------------------------

    this.attachVideoStream();

    // --------------------------------------------------------
    // WAIT FOR VIDEO TO ACTUALLY HAVE A FRAME
    // --------------------------------------------------------

    const video =
      this._videoRef?.nativeElement;

    if (video) {

      try {

        await video.play();

      } catch (error) {

        console.warn(
          '⚠️ Video autoplay warning:',
          error
        );

      }

    }

    // --------------------------------------------------------
    // START AI PROCTORING PRE-CHECK
    // --------------------------------------------------------

    this.startProctoringPrecheck();

    // --------------------------------------------------------
    // CAMERA/MIC READY
    // --------------------------------------------------------

    this.preCheckComplete = true;

    console.log(
      '✅ Camera and microphone pre-check completed.'
    );

    // --------------------------------------------------------
    // INITIALIZE ASSEMBLYAI WEBSOCKET
    // --------------------------------------------------------

    await this.initPreCheckSpeechWebSocket();

    console.log(
      '✅ Pre-check Speech WebSocket ready.'
    );

    // --------------------------------------------------------
    // START MICROPHONE STREAMING
    // --------------------------------------------------------

    await this.startAudioStreaming();

    console.log(
      '🎤 Pre-check microphone streaming started.'
    );

    console.log(
      '🗣️ Please say: "OK, LET\'S GO"'
    );

  } catch (error) {

    console.error(
      '❌ Failed to initialize pre-check:',
      error
    );

    this.preCheckComplete =
      false;

    this.isOkListenerActive =
      false;

    this.preCheckSpeechSocketActive =
      false;

    this.proctoringPrecheckPassed =
      false;

    this.stopProctoringPrecheck();

    this.faceStatus =
      'error';

    this.faceError =
      'Unable to access camera, microphone or security checks. Please check your permissions and try again.';
  }
}

  // ============================================================
// ASSESSMENT MEDIA STREAM INITIALIZATION
// ============================================================

async initStreams(): Promise<void> {

  console.log(
    '🎥 Initializing fresh assessment media streams...'
  );

  try {

    // ----------------------------------------------------------
    // CAMERA ONLY
    // ----------------------------------------------------------

    this.videoStream =
      await navigator.mediaDevices.getUserMedia({

        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },

        audio: false

      });


    // ----------------------------------------------------------
    // MICROPHONE ONLY
    // ----------------------------------------------------------

    this.audioStream =
      await navigator.mediaDevices.getUserMedia({

        video: false,

        audio: {

          noiseSuppression: true,

          echoCancellation: true,

          autoGainControl: true,

          channelCount: 1

        }

      });


    // ----------------------------------------------------------
    // CREATE COMBINED RECORDING STREAM
    // ----------------------------------------------------------

    this.combinedStream =
      new MediaStream([

        ...this.videoStream.getVideoTracks(),

        ...this.audioStream.getAudioTracks()

      ]);


    // ----------------------------------------------------------
    // ATTACH CAMERA
    // ----------------------------------------------------------

    if (
      this._videoRef &&
      this._videoRef.nativeElement
    ) {

      this._videoRef.nativeElement.srcObject =
        this.videoStream;

    }


    console.log(
      '🎥 Video tracks:',
      this.videoStream.getVideoTracks().length
    );

    console.log(
      '🎤 Audio tracks:',
      this.audioStream.getAudioTracks().length
    );

    console.log(
      '✅ Fresh assessment media streams initialized.'
    );

  } catch (error) {

    console.error(
      '❌ Failed to initialize assessment streams:',
      error
    );

    throw error;

  }

}


  // ============================================================
  // VIDEO ATTACHMENT
  // ============================================================

  private attachVideoStream(): void {

    if (
      this._videoRef &&
      this._videoRef.nativeElement &&
      this.videoStream
    ) {

      this._videoRef.nativeElement.srcObject =
        this.videoStream;

    }
  }


  // ============================================================
  // START ASSESSMENT
  // ============================================================

  async startAssessment(): Promise<void> {

    // ------------------------------------------------------------
    // Prevent duplicate clicks / duplicate voice triggers
    // ------------------------------------------------------------
    if (
      this.assessmentStarted ||
      this.isStartingAssessment ||
      this.isGeneratingQuestions
    ) {
      return;
    }

    // ------------------------------------------------------------
    // Validate email
    // ------------------------------------------------------------
    if (!this.candidateEmail) {
      Swal.fire({
        icon: 'error',
        title: 'Candidate information missing',
        text: 'Please log in again.',
        allowOutsideClick: false
      });

      return;
    }

    // ------------------------------------------------------------
    // Validate schedule
    // ------------------------------------------------------------
    if (!this.scheduleId || this.scheduleId <= 0) {
      Swal.fire({
        icon: 'error',
        title: 'Assessment unavailable',
        text: 'Assessment schedule information is missing.',
        allowOutsideClick: false
      });

      return;
    }

    console.log('🚀 Starting JD assessment...');
    console.log('📧 Candidate:', this.candidateEmail);
    console.log('📅 Schedule:', this.scheduleId);

    this.isStartingAssessment = true;
    this.startAssessmentError = '';

    // Stop "OK Let's Go" listener
    this.stopSpeechDetection();

    clearInterval(this.preCheckInterval);

    try {

      // ==========================================================
      // STEP 1: Start assessment in backend
      // ==========================================================

      const response =
        await this.startAssessmentApi();

      console.log(
        '📥 Start assessment response:',
        response
      );

      if (!response?.success) {
        throw new Error(
          response?.message ||
          'Failed to start assessment.'
        );
      }

      // ==========================================================
      // STEP 2: Store backend-resolved candidate information
      // ==========================================================

      this.candidateId =
        Number(response.candidate_id);

      this.candidateName =
        response.candidate_name || '';

      this.candidateEmail =
        response.candidate_email || this.candidateEmail;

      this.scheduleId =
        Number(response.schedule_id);

      this.jobDescriptionId =
        Number(response.jd_id);

      this.jobDescription =
        response.jd_title || '';

      console.log(
        '✅ Candidate ID:',
        this.candidateId
      );

      console.log(
        '✅ Candidate Name:',
        this.candidateName
      );

      console.log(
        '✅ JD ID:',
        this.jobDescriptionId
      );

      console.log(
        '✅ Schedule ID:',
        this.scheduleId
      );

      // ==========================================================
      // STEP 3: Generate questions
      // ==========================================================

      this.isGeneratingQuestions = true;
      this.questionGenerationError = '';

      await this.generateAssessmentQuestions();

      // ==========================================================
      // STEP 4: Verify exactly 10 questions
      // ==========================================================

      // if (
      //   !this.assessmentQuestions ||
      //   this.assessmentQuestions.length !== 10
      // ) {
      //   throw new Error(
      //     `Expected 10 questions but received ${
      //       this.assessmentQuestions?.length || 0
      //     }.`
      //   );
      // }

      this.questionsLoaded = true;

      console.log(
        '✅ All 10 questions loaded successfully.'
      );

      // ==========================================================
      // STEP 5: Mark assessment as started
      // ==========================================================

      this.assessmentStarted = true;
      this.okDetected = true;

      // ==========================================================
      // STEP 6: Start interview pipeline
      // ==========================================================

      await this.startAssessmentPipeline();

    } catch (error: any) {

  console.error(
    '❌ Failed to start JD assessment:',
    error
  );

  this.assessmentStarted = false;
  this.okDetected = false;

  // ==========================================================
  // Detect Gemini quota / high traffic errors
  // ==========================================================

  const errorMessage = (
    error?.message ||
    error?.error?.message ||
    error?.error?.detail ||
    ''
  ).toString().toLowerCase();

  const errorStatus =
    error?.status ||
    error?.statusCode ||
    error?.error?.status ||
    0;

  let alertTitle = 'Unable to start assessment';
  let alertText =
    error?.message ||
    'Unable to start the assessment. Please try again.';

  // ----------------------------------------------------------
  // Gemini quota exceeded
  // ----------------------------------------------------------
  if (
    errorStatus === 429 ||
    errorMessage.includes('quota') ||
    errorMessage.includes('resource exhausted') ||
    errorMessage.includes('rate limit') ||
    errorMessage.includes('too many requests')
  ) {

    alertTitle = 'Gemini Quota Full';
    alertText =
      'The AI assessment service quota is currently full. Please try again tomorrow.';

  }

  // ----------------------------------------------------------
  // Gemini high traffic / temporary overload
  // ----------------------------------------------------------
  else if (
    errorStatus === 503 ||
    errorMessage.includes('overloaded') ||
    errorMessage.includes('high demand') ||
    errorMessage.includes('high traffic') ||
    errorMessage.includes('temporarily unavailable') ||
    errorMessage.includes('service unavailable')
  ) {

    alertTitle = 'AI Service Busy';
    alertText =
      'The AI assessment service is experiencing high traffic right now. Please try again later.';

  }

  // ==========================================================
  // Show ONLY ONE SweetAlert
  // ==========================================================

  await Swal.fire({
    icon: 'error',
    title: alertTitle,
    text: alertText,
    allowOutsideClick: false,
    confirmButtonText: 'OK'
  });

  // Allow user to try again
  this.okDetected = false;

  if (
    !this.assessmentCompleted &&
    !this.assessmentStarted
  ) {
    setTimeout(() => {

      if (
        !this.assessmentStarted &&
        !this.assessmentCompleted
      ) {
        this.startSpeechDetection();
      }

    }, 500);
  }

} finally {

  this.isStartingAssessment = false;
  this.isGeneratingQuestions = false;
}
  }


  // ============================================================
  // ASSESSMENT MEDIA PIPELINE
  // ============================================================

// ============================================================
// ASSESSMENT MEDIA PIPELINE
// ============================================================

async startAssessmentPipeline(): Promise<void> {

  console.log(
    '🎬 Starting JD assessment media pipeline...'
  );

  // ----------------------------------------------------------
  // SWITCH SCREEN
  // ----------------------------------------------------------

  this.currentScreen =
    'assessment';

  this.cdr.detectChanges();

  // ----------------------------------------------------------
  // STEP 1
  // STOP PRE-CHECK PROCTORING
  // ----------------------------------------------------------

  this.stopProctoringPrecheck();

  // ----------------------------------------------------------
  // STEP 2
  // COMPLETELY STOP PRE-CHECK AUDIO
  // ----------------------------------------------------------

  await this.stopPrecheckAudio();

  // ----------------------------------------------------------
  // STEP 3
  // CREATE FRESH ASSESSMENT STREAMS
  // ----------------------------------------------------------

  this.stopPrecheckCamera();

  await this.initStreams();

  // ----------------------------------------------------------
  // STEP 4
  // START VIDEO RECORDING
  // ----------------------------------------------------------

  this.startVideoRecording();

  // ----------------------------------------------------------
  // STEP 5
  // START LIVE AI PROCTORING
  // ----------------------------------------------------------

  this.startLiveProctoring();

  // ----------------------------------------------------------
  // STEP 6
  // CONNECT SPEECH WEBSOCKET
  // ----------------------------------------------------------

  await this.initWebSocket();

  // ----------------------------------------------------------
  // STEP 7
  // START MICROPHONE → WEBSOCKET
  // ----------------------------------------------------------

  await this.startAudioStreaming();

  this.startTranscriptUpdateInterval();

  // ----------------------------------------------------------
  // STEP 8
  // LOAD FIRST QUESTION
  // ----------------------------------------------------------

  if (
    this.assessmentQuestions &&
    this.assessmentQuestions.length > 0
  ) {

    this.loadNextQuestion();

  } else {

    console.error(
      '❌ No assessment questions available.'
    );
  }
}

  async generateAssessmentQuestions(): Promise<void> {

    if (!this.jobDescriptionId) {
      throw new Error(
        'Job Description ID is missing.'
      );
    }

    // ==========================================================
    // START LOADING OVERLAY
    // ==========================================================

    this.isGeneratingQuestions = true;
    this.questionGenerationError = '';

    const url =
      `${environment.apiBaseUrl}/jd/generate-questions/${this.jobDescriptionId}`;

    console.log(
      '🤖 Generating assessment questions:',
      url
    );

    try {

      // ========================================================
      // CALL BACKEND / GEMINI
      // ========================================================

      const response: any =
        await this.http.post(
          url,
          {
            candidate_id: this.candidateId,
            schedule_id: this.scheduleId
          }
        ).toPromise();

      console.log(
        '🤖 Gemini question response:',
        response
      );

      // ========================================================
      // CHECK BACKEND SUCCESS
      // ========================================================

      if (!response?.success) {

        throw new Error(
          response?.message ||
          'Question generation failed.'
        );
      }

      // ========================================================
      // STORE ATTEMPT INFORMATION
      // ========================================================

      this.attemptId =
        Number(response.attempt_id);

      this.attemptNo =
        Number(response.attempt_no);

      console.log(
        '🆔 Attempt ID:',
        this.attemptId
      );

      console.log(
        '🔢 Attempt No:',
        this.attemptNo
      );

      if (!this.attemptId) {

        throw new Error(
          'Backend did not return attempt_id.'
        );
      }

      // ========================================================
      // GET QUESTIONS
      // ========================================================

      const questions =
        response.questions;

      if (!Array.isArray(questions)) {

        throw new Error(
          'Invalid questions response from backend.'
        );
      }

      // ========================================================
      // EXPECT EXACTLY 10 QUESTIONS
      // ========================================================

      // if (questions.length !== 10) {

      //   throw new Error(
      //     `Backend returned ${questions.length} questions instead of 10.`
      //   );
      // }

      // ========================================================
      // VALIDATE QUESTIONS
      // ========================================================

      const validQuestions =
        questions.every((question: any) => {

          return (
            question &&
            question.question &&
            question.expected_answer &&
            Number(question.time_limit) > 0
          );

        });

      if (!validQuestions) {

        throw new Error(
          'One or more generated questions are invalid.'
        );
      }

      // ========================================================
      // STORE QUESTIONS
      // ========================================================

      this.assessmentQuestions =
        questions.map(
          (question: any, index: number) => ({

            question:
              question.question,

            question_text:
              question.question,

            expected_answer:
              question.expected_answer,

            time_limit:
              Number(question.time_limit),

            question_no:
              index + 1

          })
        );

      this.totalQuestions =
        this.assessmentQuestions.length;

      this.currentQuestionIndex = 0;

      console.log(
        '📚 Assessment questions loaded:',
        this.assessmentQuestions
      );

      this.cdr.detectChanges();

    } catch (error: any) {

        console.error(
          '❌ Question generation failed:',
          error
        );

        // ==========================================================
        // EXTRACT ALL POSSIBLE ERROR INFORMATION
        // ==========================================================

        const errorStatus =
          error?.status ||
          error?.statusCode ||
          error?.error?.status ||
          error?.error?.code ||
          0;

        const errorMessage = [
          error?.message,
          error?.error?.message,
          error?.error?.detail,
          error?.error?.error?.message,
          error?.error?.error?.status,
          JSON.stringify(error?.error || '')
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        console.log(
          '🔍 Gemini error status:',
          errorStatus
        );

        console.log(
          '🔍 Gemini error message:',
          errorMessage
        );


        // ==========================================================
        // GEMINI QUOTA EXCEEDED
        // ==========================================================

        if (
          errorStatus === 429 ||

          errorMessage.includes('429') ||

          errorMessage.includes('resource_exhausted') ||

          errorMessage.includes('resource exhausted') ||

          errorMessage.includes('quota exceeded') ||

          errorMessage.includes('you exceeded your current quota') ||

          errorMessage.includes('generativelanguage.googleapis.com/generate_content_free_tier_requests')
        ) {

          console.error(
            '🚫 Gemini quota exceeded.'
          );

          throw new Error(
            'Gemini quota is full. Please try again tomorrow.'
          );
        }


        // ==========================================================
        // GEMINI HIGH TRAFFIC / OVERLOADED
        // ==========================================================

        if (
          errorStatus === 503 ||

          errorMessage.includes('503') ||

          errorMessage.includes('overloaded') ||

          errorMessage.includes('high demand') ||

          errorMessage.includes('high traffic') ||

          errorMessage.includes('temporarily unavailable') ||

          errorMessage.includes('service unavailable')
        ) {

          console.error(
            '⚠️ Gemini service is currently overloaded.'
          );

          throw new Error(
            'Gemini is experiencing high traffic right now. Please try again later.'
          );
        }


        // ==========================================================
        // OTHER ERROR
        // ==========================================================

        throw error;

      } finally {

        // ==========================================================
        // ALWAYS REMOVE LOADING SCREEN
        // WHETHER SUCCESS OR ERROR
        // ==========================================================

        this.isGeneratingQuestions = false;

        this.cdr.detectChanges();
      }
  }


  // ============================================================
  // ASSESSMENT STREAM INITIALIZATION
  // ============================================================

  async initAssessmentStreams(): Promise<void> {

    console.log('🎥 Initializing assessment streams...');

    this.videoStream =
      await navigator.mediaDevices.getUserMedia({

        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },

        audio: false

      });


    this.audioStream =
      await navigator.mediaDevices.getUserMedia({

        video: false,

        audio: {
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
          channelCount: 1
        }

      });


    this.combinedStream =
      new MediaStream([

        ...this.videoStream.getVideoTracks(),

        ...this.audioStream.getAudioTracks()

      ]);


    this.attachVideoStream();

  }


  // ============================================================
  // VIDEO RECORDING
  // ============================================================

  startVideoRecording(): void {

    if (!this.combinedStream) {

      console.error(
        '❌ Cannot start recording: combined stream missing'
      );

      return;
    }


    this.fullVideo = [];


    this.videoRecorder =
      new MediaRecorder(

        this.combinedStream,

        {
          mimeType: 'video/webm;codecs=vp8'
        }

      );


    this.videoRecorder.onstart = () => {

      console.log(
        '🎥 JD Assessment Recording Started'
      );

    };


    this.videoRecorder.ondataavailable =
      (event: BlobEvent) => {

        if (event.data.size > 0) {

          this.fullVideo.push(event.data);

        }

      };


    this.videoRecorder.onstop = () => {

      console.log(
        '🎬 JD Assessment Recording Finished'
      );

      /*
       * If JD assessment requires video/face analysis,
       * we will connect the backend here.
       */

    };


    this.videoRecorder.start(1000);

  }


  // ============================================================
  // SPEECH WEBSOCKET URL
  // ============================================================
  private getSpeechWebSocketUrl(): string {

    const hostname =
      window.location.hostname;

    // Local Angular development
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1'
    ) {

      return 'ws://127.0.0.1:8000/ws/audio';

    }

    // Production:
    // https://ai.ignitiainfotech.com/online-test
    //      -> wss://ai.ignitiainfotech.com/online-test/ws/audio
    const protocol =
      window.location.protocol === 'https:'
        ? 'wss:'
        : 'ws:';

    return (
      `${protocol}//${window.location.host}/online-test/ws/audio`
    );
  }

  async initPreCheckSpeechWebSocket(): Promise<void> {

    console.log(
      '🔌 Initializing pre-check AssemblyAI WebSocket...'
    );

    // ----------------------------------------------------------
    // CLOSE OLD PRE-CHECK SOCKET ONLY
    // ----------------------------------------------------------

    if (
      this.preCheckSpeechSocket &&
      (
        this.preCheckSpeechSocket.readyState === WebSocket.OPEN ||
        this.preCheckSpeechSocket.readyState === WebSocket.CONNECTING
      )
    ) {

      console.log(
        '🛑 Closing old pre-check WebSocket...'
      );

      try {
        this.preCheckSpeechSocket.close(
          1000,
          'Reinitializing pre-check'
        );
      } catch {}

    }

    this.preCheckSpeechSocket = null;
    this.preCheckSpeechSocketActive = false;

    // ----------------------------------------------------------
    // CREATE NEW PRE-CHECK SOCKET
    // ----------------------------------------------------------

    const wsUrl =
      this.getSpeechWebSocketUrl();

    console.log(
      '🔌 Pre-check WebSocket URL:',
      wsUrl
    );

    const socket =
      new WebSocket(wsUrl);

    socket.binaryType =
      'arraybuffer';

    this.preCheckSpeechSocket =
      socket;

    // ----------------------------------------------------------
    // WAIT FOR OPEN
    // ----------------------------------------------------------

    await new Promise<void>((resolve, reject) => {

      let settled = false;

      const timeout =
        window.setTimeout(() => {

          if (settled) {
            return;
          }

          settled = true;

          console.error(
            '❌ Pre-check WebSocket connection timeout.'
          );

          try {
            socket.close(
              1000,
              'Connection timeout'
            );
          } catch {}

          reject(
            new Error(
              'Pre-check WebSocket connection timeout'
            )
          );

        }, 15000);

      socket.onopen = () => {

        if (settled) {
          return;
        }

        settled = true;

        clearTimeout(timeout);

        console.log(
          '✅ Pre-check Speech WebSocket Connected'
        );

        this.isSocketReady = true;
        this.preCheckSpeechSocketActive = true;
        this.isOkListenerActive = true;

        resolve();

      };

      socket.onerror = (error: Event) => {

        console.error(
          '❌ Pre-check Speech WebSocket Error:',
          error
        );

        if (!settled) {

          settled = true;

          clearTimeout(timeout);

          this.isSocketReady = false;
          this.preCheckSpeechSocketActive = false;

          reject(
            new Error(
              'Pre-check Speech WebSocket connection failed'
            )
          );

        }

      };

      socket.onclose = (event: CloseEvent) => {

        console.warn(
          '🔌 Pre-check Speech WebSocket Closed',
          'Code:',
          event.code,
          'Reason:',
          event.reason,
          'Clean:',
          event.wasClean
        );

        this.isSocketReady = false;
        this.preCheckSpeechSocketActive = false;

        if (!settled) {

          settled = true;

          clearTimeout(timeout);

          reject(
            new Error(
              `Pre-check WebSocket closed before opening. Code=${event.code}, Reason=${event.reason || 'none'}`
            )
          );

        }

      };

    });

// ----------------------------------------------------------
// TRANSCRIPT HANDLER
// ----------------------------------------------------------

socket.onmessage = (event: MessageEvent) => {

  try {

    const data = JSON.parse(event.data);

    this.ngZone.run(() => {

      // ==========================================================
      // SILENCE TIMEOUT
      // ==========================================================

      if (data.type === 'silence_timeout') {

        console.log(
          '⏰ Candidate silence timeout received'
        );

        return;
      }

      // ==========================================================
      // ONLY PROCESS TRANSCRIPT MESSAGES
      // ==========================================================

      if (data.type !== 'transcript') {
        return;
      }

      // ==========================================================
      // IGNORE WHILE AI IS SPEAKING
      // ==========================================================

      if (this.isSpeaking) {
        return;
      }

      const transcript =
        String(data.transcript || '').trim();

      if (!transcript) {
        return;
      }

      const isFinal =
        data.final === true ||
        data.end_of_turn === true;

      const turnOrder =
        data.turn_order !== undefined &&
        data.turn_order !== null
          ? Number(data.turn_order)
          : null;

      console.log(
        '🎤 STT:',
        transcript
      );

      console.log(
        '📌 Turn:',
        turnOrder,
        '| Final:',
        isFinal
      );

      // ==========================================================
      // CANDIDATE STARTED SPEAKING
      // ==========================================================

      if (!this.candidateStartedSpeaking) {

        this.candidateStartedSpeaking = true;

        console.log(
          '🎤 Candidate started answering'
        );

        if (this.silenceTimer) {

          clearTimeout(
            this.silenceTimer
          );

          this.silenceTimer = null;
        }
      }

      // ==========================================================
      // NEW TURN
      // ==========================================================

      if (
        turnOrder !== null &&
        this.currentTurnOrder !== turnOrder
      ) {

        console.log(
          '🆕 New STT turn:',
          turnOrder
        );

        this.currentTurnOrder =
          turnOrder;

        this.liveTranscript = '';
      }

      // ==========================================================
      // PARTIAL / LIVE TRANSCRIPT
      // ==========================================================
      //
      // IMPORTANT:
      //
      // AssemblyAI partial transcript is a revision of the
      // CURRENT turn.
      //
      // Therefore REPLACE it.
      //
      // NEVER:
      //
      // this.liveTranscript += transcript
      //
      // ==========================================================

      if (!isFinal) {

        this.liveTranscript =
          transcript;

        console.log(
          '🟡 LIVE STT:',
          this.liveTranscript
        );

        // Do NOT modify finalTranscript here.
        // Do NOT append to answer here.
        //
        // The 5-second interval will display:
        //
        // finalTranscript + latest liveTranscript

        return;
      }

      // ==========================================================
      // FINAL TRANSCRIPT
      // ==========================================================
      //
      // Commit this turn exactly once.
      //
      // ==========================================================

      if (
        turnOrder !== null &&
        this.lastFinalTurnOrder === turnOrder
      ) {

        console.log(
          '⚠️ Duplicate final turn ignored:',
          turnOrder
        );

        return;
      }

      // Mark turn finalized

      if (turnOrder !== null) {

        this.lastFinalTurnOrder =
          turnOrder;
      }

      console.log(
        '✅ FINAL STT:',
        transcript
      );

      // ----------------------------------------------------------
      // Commit ONE clean final segment
      // ----------------------------------------------------------

      this.finalTranscript = (
        this.finalTranscript +
        ' ' +
        transcript
      ).trim();

      // ----------------------------------------------------------
      // Clear the partial version
      // ----------------------------------------------------------

      this.liveTranscript = '';

      // ----------------------------------------------------------
      // Replace displayed answer
      // ----------------------------------------------------------

      this.answer =
        this.finalTranscript;

      console.log(
        '📄 CLEAN ANSWER:',
        this.answer
      );

      this.cdr.detectChanges();

      this.scrollTranscriptToBottom();

    });

  } catch (error) {

    console.error(
      '❌ Invalid WebSocket message:',
      error
    );

  }

};
    // ----------------------------------------------------------
    // AFTER OPEN ERROR/CLOSE HANDLERS
    // ----------------------------------------------------------

    socket.onerror =
      (error: Event) => {

        console.error(
          '❌ Pre-check Speech WebSocket Error:',
          error
        );

        this.isSocketReady = false;
        this.preCheckSpeechSocketActive = false;

      };

    socket.onclose =
      (event: CloseEvent) => {

        console.log(
          '🔌 Pre-check Speech WebSocket Closed',
          'Code:',
          event.code,
          'Reason:',
          event.reason,
          'Clean:',
          event.wasClean
        );

        this.isSocketReady = false;
        this.preCheckSpeechSocketActive = false;

      };

  }

  private waitForPreCheckSocket(): Promise<void> {

    if (
      this.preCheckSpeechSocket &&
      this.preCheckSpeechSocket.readyState === WebSocket.OPEN
    ) {

      console.log(
        '🟢 Pre-check WebSocket already OPEN'
      );

      return Promise.resolve();

    }

    return new Promise((resolve, reject) => {

      const socket =
        this.preCheckSpeechSocket;

      if (!socket) {

        reject(
          new Error(
            'Pre-check WebSocket was not created'
          )
        );

        return;

      }

      const timeout =
        window.setTimeout(() => {

          reject(
            new Error(
              'Pre-check WebSocket connection timeout'
            )
          );

        }, 15000);

      const onOpen = () => {

        clearTimeout(timeout);

        cleanup();

        resolve();

      };

      const onError = () => {

        clearTimeout(timeout);

        cleanup();

        reject(
          new Error(
            'Pre-check WebSocket connection failed'
          )
        );

      };

      const cleanup = () => {

        socket.removeEventListener(
          'open',
          onOpen
        );

        socket.removeEventListener(
          'error',
          onError
        );

      };

      socket.addEventListener(
        'open',
        onOpen,
        { once: true }
      );

      socket.addEventListener(
        'error',
        onError,
        { once: true }
      );

    });

  }

  // ============================================================
  // WEBSOCKET
  // ============================================================

async initWebSocket(): Promise<void> {

  console.log(
    '🔌 Initializing Speech-to-Text WebSocket...'
  );

  // ----------------------------------------------------------
  // CLOSE OLD ASSESSMENT SOCKET
  // ----------------------------------------------------------

  if (
    this.socket &&
    (
      this.socket.readyState === WebSocket.OPEN ||
      this.socket.readyState === WebSocket.CONNECTING
    )
  ) {

    console.log(
      '🛑 Closing old assessment Speech WebSocket...'
    );

    try {

      this.socket.close(
        1000,
        'Reinitializing assessment'
      );

    } catch {}

  }

  this.socket = null;

  // ----------------------------------------------------------
  // RESET TRANSCRIPT STATE
  // ----------------------------------------------------------

  this.liveTranscript = '';
  this.finalTranscript = '';

  this.currentTurnOrder = null;
  this.lastFinalTurnOrder = null;

  this.answer = '';

  // ----------------------------------------------------------
  // CREATE ASSESSMENT SOCKET
  // ----------------------------------------------------------

  const wsUrl =
    this.getSpeechWebSocketUrl();

  console.log(
    '🔌 Assessment WebSocket URL:',
    wsUrl
  );

  const socket =
    new WebSocket(wsUrl);

  socket.binaryType =
    'arraybuffer';

  this.socket =
    socket;

  // ----------------------------------------------------------
  // WAIT UNTIL OPEN
  // ----------------------------------------------------------

  await new Promise<void>((resolve, reject) => {

    let settled = false;

    const timeout =
      window.setTimeout(() => {

        if (settled) {
          return;
        }

        settled = true;

        console.error(
          '❌ Assessment Speech WebSocket connection timeout.'
        );

        try {

          socket.close(
            1000,
            'Connection timeout'
          );

        } catch {}

        reject(
          new Error(
            'Assessment Speech WebSocket connection timeout'
          )
        );

      }, 15000);

    socket.onopen = () => {

      if (settled) {
        return;
      }

      settled = true;

      clearTimeout(timeout);

      console.log(
        '✅ Speech WebSocket Connected'
      );

      this.isSocketReady = true;

      resolve();

    };

    socket.onerror = (error: Event) => {

      console.error(
        '❌ Speech WebSocket Error:',
        error
      );

      if (!settled) {

        settled = true;

        clearTimeout(timeout);

        this.isSocketReady = false;

        reject(
          new Error(
            'Assessment Speech WebSocket connection failed'
          )
        );

      }

    };

    socket.onclose = (event: CloseEvent) => {

      console.warn(
        '🔌 Speech WebSocket Closed',
        'Code:',
        event.code,
        'Reason:',
        event.reason,
        'Clean:',
        event.wasClean
      );

      this.isSocketReady = false;

      if (!settled) {

        settled = true;

        clearTimeout(timeout);

        reject(
          new Error(
            `Assessment WebSocket closed before opening. Code=${event.code}, Reason=${event.reason || 'none'}`
          )
        );

      }

    };

  });

  // ----------------------------------------------------------
  // TRANSCRIPT HANDLER
  // ----------------------------------------------------------

  socket.onmessage =
    (event: MessageEvent) => {

      try {

        const data =
          JSON.parse(event.data);

        this.ngZone.run(() => {

          // ==========================================================
          // SILENCE TIMEOUT
          // ==========================================================

          if (
            data.type === 'silence_timeout'
          ) {

            console.log(
              '⏰ Candidate silence timeout received'
            );

            return;
          }

          // ==========================================================
          // ONLY PROCESS TRANSCRIPT MESSAGES
          // ==========================================================

          if (
            data.type !== 'transcript'
          ) {
            return;
          }

          // ==========================================================
          // IGNORE WHILE AI QUESTION IS SPEAKING
          // ==========================================================

          if (this.isSpeaking) {
            return;
          }

          const transcript =
            String(
              data.transcript || ''
            ).trim();

          if (!transcript) {
            return;
          }

          // ==========================================================
          // FINAL / PARTIAL
          // ==========================================================

          const isFinal =
            data.final === true ||
            data.end_of_turn === true;

          const turnOrder =
            data.turn_order !== undefined &&
            data.turn_order !== null
              ? Number(data.turn_order)
              : null;

          console.log(
            '🎤 STT:',
            transcript
          );

          console.log(
            '📌 Turn:',
            turnOrder,
            '| Final:',
            isFinal
          );

          // ==========================================================
          // CANDIDATE STARTED SPEAKING
          // ==========================================================

          if (
            !this.candidateStartedSpeaking
          ) {

            this.candidateStartedSpeaking =
              true;

            console.log(
              '🎤 Candidate started answering'
            );

            if (this.silenceTimer) {

              clearTimeout(
                this.silenceTimer
              );

              this.silenceTimer =
                null;
            }

          }

          // ==========================================================
          // NEW SPEECH TURN
          // ==========================================================

          if (
            turnOrder !== null &&
            this.currentTurnOrder !== turnOrder
          ) {

            console.log(
              '🆕 New STT turn:',
              turnOrder
            );

            this.currentTurnOrder =
              turnOrder;

            this.liveTranscript = '';
          }

          // ==========================================================
          // PARTIAL / LIVE TRANSCRIPT
          // ==========================================================
          //
          // NEVER APPEND PARTIAL TRANSCRIPTS.
          // Replace the current live transcript.
          //
          // ==========================================================

          if (!isFinal) {

            this.liveTranscript =
              transcript;

            console.log(
              '🟡 LIVE STT:',
              this.liveTranscript
            );

            // ------------------------------------------------------
            // DISPLAY:
            //
            // finalized text
            // +
            // latest partial text
            // ------------------------------------------------------

            this.answer = (
              this.finalTranscript +
              ' ' +
              this.liveTranscript
            ).trim();

            this.cdr.detectChanges();

            this.scrollTranscriptToBottom();

            return;
          }

          // ==========================================================
          // FINAL TRANSCRIPT
          // ==========================================================

          // Prevent duplicate final turn
          if (
            turnOrder !== null &&
            this.lastFinalTurnOrder === turnOrder
          ) {

            console.log(
              '⚠️ Duplicate final turn ignored:',
              turnOrder
            );

            return;
          }

          // Mark turn as finalized
          if (turnOrder !== null) {

            this.lastFinalTurnOrder =
              turnOrder;
          }

          console.log(
            '✅ FINAL STT:',
            transcript
          );

          // ----------------------------------------------------------
          // COMMIT FINAL TEXT ONCE
          // ----------------------------------------------------------

          this.finalTranscript = (
            this.finalTranscript +
            ' ' +
            transcript
          ).trim();

          // ----------------------------------------------------------
          // CLEAR PARTIAL
          // ----------------------------------------------------------

          this.liveTranscript = '';

          // ----------------------------------------------------------
          // REPLACE DISPLAYED ANSWER
          // ----------------------------------------------------------

          this.answer =
            this.finalTranscript;

          console.log(
            '📄 CLEAN ANSWER:',
            this.answer
          );

          this.cdr.detectChanges();

        });

      } catch (error) {

        console.error(
          '❌ Invalid WebSocket message:',
          error
        );

      }

    };

  // ----------------------------------------------------------
  // SOCKET ERROR
  // ----------------------------------------------------------

  socket.onerror =
    (error: Event) => {

      console.error(
        '❌ Speech WebSocket Error:',
        error
      );

      this.isSocketReady = false;

    };

  // ----------------------------------------------------------
  // SOCKET CLOSE
  // ----------------------------------------------------------

  socket.onclose =
    (event: CloseEvent) => {

      console.log(
        '🔌 Speech WebSocket Closed',
        'Code:',
        event.code,
        'Reason:',
        event.reason,
        'Clean:',
        event.wasClean
      );

      this.isSocketReady = false;

    };

}


// ============================================================
// PERIODIC TRANSCRIPT UPDATE
// ============================================================

private startTranscriptUpdateInterval(): void {

  this.stopTranscriptUpdateInterval();

  this.transcriptUpdateInterval =
    window.setInterval(() => {

      if (
        this.assessmentCompleted ||
        this.isInterviewFinishing ||
        this.isSpeaking
      ) {
        return;
      }

      const displayText = (
        this.finalTranscript +
        ' ' +
        this.liveTranscript
      ).trim();

      if (!displayText) {
        return;
      }

      this.ngZone.run(() => {

        // IMPORTANT:
        // Always REPLACE answer.
        // Never append to existing answer.

        this.answer =
          displayText;

        console.log(
          '📝 5-second STT update:',
          this.answer
        );

        this.cdr.detectChanges();

        this.scrollTranscriptToBottom();

      });

    }, this.TRANSCRIPT_UPDATE_INTERVAL_MS);
}

private stopTranscriptUpdateInterval(): void {

  if (this.transcriptUpdateInterval) {

    clearInterval(
      this.transcriptUpdateInterval
    );

    this.transcriptUpdateInterval = null;

  }
}

// ============================================================
// MICROPHONE → WEBSOCKET
// ============================================================

  async startAudioStreaming(): Promise<void> {

    if (!this.audioStream) {

      console.error(
        '❌ Audio stream unavailable'
      );

      return;
    }

    const audioTracks =
      this.audioStream.getAudioTracks();

    if (audioTracks.length === 0) {

      console.error(
        '❌ No microphone audio track found'
      );

      return;
    }

    // ----------------------------------------------------------
    // SELECT SOCKET
    // ----------------------------------------------------------

    const activeSocket =
      this.preCheckSpeechSocketActive
        ? this.preCheckSpeechSocket
        : this.socket;

    if (
      !activeSocket ||
      activeSocket.readyState !== WebSocket.OPEN
    ) {

      console.error(
        '❌ Speech WebSocket is not OPEN'
      );

      console.log(
        'Pre-check active:',
        this.preCheckSpeechSocketActive
      );

      console.log(
        'Pre-check socket state:',
        this.preCheckSpeechSocket?.readyState
      );

      console.log(
        'Assessment socket state:',
        this.socket?.readyState
      );

      return;
    }

    try {

      // --------------------------------------------------------
      // CREATE AUDIO CONTEXT
      // --------------------------------------------------------

      this.audioContext =
        new AudioContext({
          sampleRate: 16000
        });

      await this.audioContext.resume();

      // --------------------------------------------------------
      // MICROPHONE SOURCE
      // --------------------------------------------------------

      this.streamSource =
        this.audioContext.createMediaStreamSource(
          this.audioStream
        );

      // --------------------------------------------------------
      // SCRIPT PROCESSOR
      //
      // Kept for now because this is the existing stable
      // PCM pipeline. It can be migrated to AudioWorklet later.
      // --------------------------------------------------------

      this.streamProcessor =
        this.audioContext.createScriptProcessor(
          4096,
          1,
          1
        );

      // --------------------------------------------------------
      // ZERO-VOLUME OUTPUT
      // --------------------------------------------------------

      this.streamGain =
        this.audioContext.createGain();

      this.streamGain.gain.value = 0;

      // --------------------------------------------------------
      // AUDIO GRAPH
      // --------------------------------------------------------

      this.streamSource.connect(
        this.streamProcessor
      );

      this.streamProcessor.connect(
        this.streamGain
      );

      this.streamGain.connect(
        this.audioContext.destination
      );

      console.log(
        '🔇 Microphone monitoring/output disabled.'
      );

      // --------------------------------------------------------
      // PROCESS MICROPHONE AUDIO
      // --------------------------------------------------------

      this.streamProcessor.onaudioprocess =
        (event: AudioProcessingEvent) => {

          /*
           * Re-read the socket state on every audio callback.
           * This prevents sending to a stale/closed socket.
           */

          const socket =
            this.preCheckSpeechSocketActive
              ? this.preCheckSpeechSocket
              : this.socket;

          if (
            !socket ||
            socket.readyState !== WebSocket.OPEN
          ) {

            return;

          }

          // ------------------------------------------------------
          // DURING AI SPEECH
          //
          // During the actual assessment, don't send microphone
          // audio while browser TTS is speaking the question.
          //
          // Pre-check remains active.
          // ------------------------------------------------------

          if (
            this.isSpeaking &&
            !this.preCheckSpeechSocketActive
          ) {

            return;

          }

          const input =
            event.inputBuffer.getChannelData(0);

          // ------------------------------------------------------
          // FLOAT32 → INT16 PCM
          // ------------------------------------------------------

          const pcmData =
            new Int16Array(
              input.length
            );

          for (
            let i = 0;
            i < input.length;
            i++
          ) {

            const sample =
              Math.max(
                -1,
                Math.min(
                  1,
                  input[i]
                )
              );

            pcmData[i] =
              sample < 0
                ? sample * 0x8000
                : sample * 0x7fff;

          }

          // ------------------------------------------------------
          // SEND PCM
          // ------------------------------------------------------

          try {

            socket.send(
              pcmData.buffer
            );

          } catch (error) {

            console.error(
              '❌ Failed to send audio to Speech WebSocket:',
              error
            );

          }

        };

      console.log(
        '🎤 Microphone streaming started.'
      );

      console.log(
        '📡 Audio destination:',
        this.preCheckSpeechSocketActive
          ? 'PRE-CHECK SPEECH WEBSOCKET'
          : 'ASSESSMENT SPEECH WEBSOCKET'
      );

    } catch (error) {

      console.error(
        '❌ Failed to start microphone streaming:',
        error
      );

    }

  }


  // ============================================================
  // PRE-START VOICE ACTIVATION
  // ============================================================

  startSpeechDetection(): void {

    if (this.isOkListenerActive) {
      return;
    }

    if (this.assessmentStarted) {
      return;
    }

    // We are intentionally starting the listener again
    this.isStoppingSpeechDetection = false;

    const SpeechRec =
      (window as any).webkitSpeechRecognition ||
      (window as any).SpeechRecognition;

    if (!SpeechRec) {
      console.warn(
        '⚠️ Browser Speech Recognition is not supported'
      );
      return;
    }

    this.isOkListenerActive = true;

    this.speechRecognitionInstance =
      new SpeechRec();

    this.speechRecognitionInstance.continuous = false;
    this.speechRecognitionInstance.lang = 'en-IN';
    this.speechRecognitionInstance.interimResults = false;

    this.speechRecognitionInstance.onresult =
      (event: any) => {

        if (this.assessmentStarted) {
          return;
        }

        const message =
          event.results[
            event.results.length - 1
          ][0]
            .transcript
            .toLowerCase()
            .trim();

        console.log(
          '🎙️ Pre-start speech:',
          message
        );

        if (
          message === 'ok' ||
          message === 'okay' ||
          message.includes('ok let') ||
          message.includes('lets go') ||
          message.includes("let's go")
        ) {

          console.log(
            '🚀 Start phrase detected'
          );

          // IMPORTANT:
          // Mark this BEFORE stopping recognition.
          // Otherwise onend can restart it.
          this.okDetected = true;
          this.isStoppingSpeechDetection = true;

          this.stopSpeechDetection();

          this.ngZone.run(() => {
            this.startAssessment();
          });

        }

      };


    this.speechRecognitionInstance.onend =
      () => {

        this.isOkListenerActive = false;

        // ---------------------------------------------------------
        // IMPORTANT
        // Do NOT restart if recognition was intentionally stopped.
        // ---------------------------------------------------------

        if (this.isStoppingSpeechDetection) {

          console.log(
            '🛑 Pre-start Speech Recognition intentionally stopped.'
          );

          return;
        }

        if (
          !this.okDetected &&
          !this.assessmentStarted &&
          !this.assessmentCompleted
        ) {

          setTimeout(() => {

            if (
              !this.isStoppingSpeechDetection &&
              !this.okDetected &&
              !this.assessmentStarted &&
              !this.assessmentCompleted
            ) {

              console.log(
                '🔄 Restarting pre-start Speech Recognition...'
              );

              this.startSpeechDetection();

            }

          }, 300);

        }

      };


    this.speechRecognitionInstance.onerror =
      (error: any) => {

        // "aborted" is expected when recognition.stop()
        // is called intentionally.
        if (
          error.error === 'aborted' ||
          error.error === 'no-speech'
        ) {
          return;
        }

        console.error(
          '❌ Pre-start Speech Recognition Error:',
          error.error
        );

      };


    try {

      this.speechRecognitionInstance.start();

      console.log(
        '🎤 Pre-start Speech Recognition Started'
      );

    } catch (error) {

      console.error(
        '❌ Failed to start speech recognition:',
        error
      );

      this.isOkListenerActive = false;
    }

  }


  // ============================================================
  // STOP PRE-START SPEECH
  // ============================================================

  stopSpeechDetection(): void {

    // Tell onend that this is an intentional stop.
    this.isStoppingSpeechDetection = true;

    const recognition =
      this.speechRecognitionInstance;

    if (recognition) {

      try {
        recognition.stop();
      } catch {
        // Recognition may already be stopped.
      }

    }

    this.speechRecognitionInstance = null;
    this.isOkListenerActive = false;

  }


  // ============================================================
  // LOAD NEXT QUESTION
  // ============================================================

  loadNextQuestion(): void {

     if (
      !this.assessmentQuestions ||
      this.currentQuestionIndex >=
        this.assessmentQuestions.length
    ) {

      console.log(
        'ℹ️ No more questions to load.'
      );

      return;
    }

    // Stop previous question timer
    clearInterval(this.interval);

    // Clear silence timer
    if (this.silenceTimer) {

      clearTimeout(
        this.silenceTimer
      );

      this.silenceTimer = null;
    }

    this.candidateStartedSpeaking =
      false;

    this.questionSkippedDueToSilence =
      false;

    this.answer = '';

    this.finalTranscript = '';
    this.liveTranscript = '';

    this.currentTurnOrder = null;
    this.lastFinalTurnOrder = null;

    this.currentQuestion =
      this.assessmentQuestions[
        this.currentQuestionIndex
      ];

    this.currentQuestionText =
      this.currentQuestion.question_text ||
      this.currentQuestion.question ||
      '';

    this.questionStartTime =
      Date.now();

    console.log(
      `📚 Question ${
        this.currentQuestionIndex + 1
      }/${this.assessmentQuestions.length}`
    );

    console.log(
      `⏱️ Time limit: ${
        Number(this.currentQuestion.time_limit) || 120
      } seconds`
    );

    // IMPORTANT:
    // Start countdown for this question
    this.resetTimer();

    this.speakQuestion(
      this.currentQuestionText
    );

    this.cdr.detectChanges();
  }

  // ============================================================
  // TEXT TO SPEECH
  // ============================================================

speakQuestion(text: string): void {

  if (!text) {
    return;
  }


  // Stop previous speech
  window.speechSynthesis.cancel();


  // IMPORTANT:
  // Microphone → WebSocket is blocked while AI speaks.
  this.isSpeaking = true;


  const utterance =
    new SpeechSynthesisUtterance(text);


  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;


  utterance.onend = () => {

    this.ngZone.run(() => {

      this.isSpeaking = false;

      console.log(
        '🔊 Question finished speaking'
      );

      this.startSilenceTimer();

    });

  };


  utterance.onerror = (error: SpeechSynthesisErrorEvent) => {

    console.error(
      '❌ TTS error:',
      error
    );

    this.ngZone.run(() => {

      this.isSpeaking = false;

    });

  };


  window.speechSynthesis.speak(
    utterance
  );

}

  // ============================================================
  // SILENCE TIMER
  // ============================================================

  startSilenceTimer(): void {

    if (this.silenceTimer) {

      clearTimeout(
        this.silenceTimer
      );

    }


    this.silenceTimer =
      setTimeout(() => {

        this.ngZone.run(() => {

          if (
            this.candidateStartedSpeaking ||
            this.assessmentCompleted
          ) {

            return;

          }


          Swal.fire({

            title:
              'No Response Detected',

            text:
              'No speech was detected for 10 seconds. Are you still thinking about your answer?',

            icon: 'question',

            showCancelButton: true,

            confirmButtonText:
              'Skip Question',

            cancelButtonText:
              'Continue Answering',

            allowOutsideClick:
              false,

            allowEscapeKey:
              false

          }).then((result) => {

            if (
              result.isConfirmed
            ) {

              this.questionSkippedDueToSilence =
                true;

              this.answer =
                'Candidate did not answer this question.';

              this.handleNextQuestion();

            } else {

              this.startSilenceTimer();

            }

          });

        });

      }, 10000);

  }


  // ============================================================
  // NEXT QUESTION
  // ============================================================

  async handleNextQuestion(): Promise<void> {

    if (
      this.assessmentCompleted ||
      this.isInterviewFinishing ||
      this.isMovingToNextQuestion
    ) {
      return;
    }

    this.isMovingToNextQuestion = true;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    clearInterval(this.interval);

    try {

      // this.flushPendingTranscript();

      // ==========================================================
      // SAVE CURRENT QUESTION ONCE
      // ==========================================================

      await this.saveCurrentAnswer();

      console.log(
        `✅ Question ${this.currentQuestionIndex + 1} saved`
      );

      // ==========================================================
      // MOVE TO NEXT QUESTION
      // ==========================================================

      this.currentQuestionIndex++;

      this.answer = '';

      // ==========================================================
      // ALL 10 QUESTIONS COMPLETED
      // ==========================================================

      if (
        this.currentQuestionIndex >=
        this.assessmentQuestions.length
      ) {

        console.log(
          '🏁 All 10 questions completed. Finishing assessment...'
        );

        // IMPORTANT:
        // The final question was already saved above.
        // Therefore finishAssessment(false) MUST NOT save it again.
        await this.finishAssessment(false);

        return;
      }

      // ==========================================================
      // LOAD NEXT QUESTION
      // ==========================================================

      this.loadNextQuestion();

    } catch (error) {

      console.error(
        '❌ Failed to save answer:',
        error
      );

      await Swal.fire({
        icon: 'error',
        title: 'Answer not saved',
        text: 'Your answer could not be saved. Please try again.',
        confirmButtonText: 'Retry',
        allowOutsideClick: false
      });

    } finally {

      this.isMovingToNextQuestion = false;
    }
  }


  // ============================================================
  // SAVE CURRENT ANSWER
  // ============================================================

  async saveCurrentAnswer(answerOverride?: string): Promise<void> {
    if (!this.currentQuestion) {
      return;
    }

    if (!this.attemptId) {
      console.error('❌ Cannot save answer: attemptId is missing.');
      return;
    }

    const questionNo = this.currentQuestionIndex + 1;

    const answerText =
      answerOverride !== undefined
        ? answerOverride
        : (this.answer || '').trim();

    try {
      const response = await firstValueFrom(
        this.http.put<any>(
          `${environment.apiBaseUrl}/jd/assessment/${this.attemptId}/question/${questionNo}/answer`,
          {
            answer_text: answerText
          }
        )
      );

      console.log('✅ JD answer saved:', response);

    } catch (error) {
      console.error(
        `❌ Failed to save answer for question ${questionNo}:`,
        error
      );

      throw error;
    }
  }

  async skipQuestion(): Promise<void> {

    if (
      this.assessmentCompleted ||
      this.isInterviewFinishing ||
      this.isMovingToNextQuestion
    ) {
      return;
    }

    this.isMovingToNextQuestion = true;

    const skippedMessage =
      'Candidate skipped this question manually.';

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    clearInterval(this.interval);

    try {

      // ==========================================================
      // SAVE SKIPPED QUESTION ONCE
      // ==========================================================

      await this.saveCurrentAnswer(skippedMessage);

      console.log(
        `⏭️ Question ${this.currentQuestionIndex + 1} skipped and saved`
      );

      // ==========================================================
      // MOVE TO NEXT
      // ==========================================================

      this.currentQuestionIndex++;

      this.answer = '';

      // ==========================================================
      // LAST QUESTION WAS SKIPPED
      // ==========================================================

      if (
        this.currentQuestionIndex >=
        this.assessmentQuestions.length
      ) {

        console.log(
          '🏁 Last question skipped. Finishing assessment...'
        );

        // DO NOT save Q10 again
        await this.finishAssessment(false);

        return;
      }

      // ==========================================================
      // NEXT QUESTION
      // ==========================================================

      this.loadNextQuestion();

    } catch (error) {

      console.error(
        '❌ Could not save skipped question:',
        error
      );

      await Swal.fire({
        icon: 'error',
        title: 'Unable to Skip',
        text: 'The question could not be skipped. Please try again.',
        confirmButtonText: 'OK'
      });

    } finally {

      this.isMovingToNextQuestion = false;
    }
  }


  // ============================================================
  // TIMER
  // ============================================================

  startTimer(): void {

    clearInterval(this.interval);

    this.interval = setInterval(() => {

      if (this.timeLeft > 0) {

        this.timeLeft--;

        this.cdr.detectChanges();

      } else {

        clearInterval(this.interval);

        console.log(
          `⏰ Time ended for Question ${this.currentQuestionIndex + 1}`
        );

        // Automatically save the current answer
        // and move to the next question.
        this.handleNextQuestion();

      }

    }, 1000);

  }


  resetTimer(): void {

    clearInterval(this.interval);

    this.timeLeft =
      Number(this.currentQuestion?.time_limit) || 120;

    this.cdr.detectChanges();

    this.startTimer();
  }


  get formattedTime(): string {

    const minutes =
      Math.floor(
        this.timeLeft / 60
      );


    const seconds =
      this.timeLeft % 60;


    return `${minutes}:${
      seconds < 10
        ? '0'
        : ''
    }${seconds}`;

  }


  // ============================================================
  // FINISH ASSESSMENT
  // ============================================================

  async finishAssessment(saveFinalAnswer: boolean = true): Promise<void> {
    if (this.isInterviewFinishing || this.assessmentCompleted) {
      return;
    }

    this.stopTranscriptUpdateInterval();

    this.isInterviewFinishing = true;

    console.log('🏁 Finishing JD Assessment...');

    clearInterval(this.interval);

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    try {
      // ------------------------------------------------------------
      // Save final question
      // ------------------------------------------------------------
      if (saveFinalAnswer && this.currentQuestion) {

        await this.saveCurrentAnswer();

        console.log(
          `✅ Final question ${
            this.currentQuestionIndex + 1
          } saved`
        );

      } else {

        console.log(
          '✅ Final question was already saved. Skipping duplicate save.'
        );

      }

      // ------------------------------------------------------------
      // Mark assessment completed
      // ------------------------------------------------------------
      this.assessmentCompleted = true;

      // ------------------------------------------------------------
      // STOP LIVE AI PROCTORING
      // ------------------------------------------------------------

      this.stopLiveProctoring();

      console.log(
        '🛡️ Live proctoring stopped.'
      );

      // ------------------------------------------------------------
      // Stop TTS
      // ------------------------------------------------------------
      window.speechSynthesis.cancel();
      this.isSpeaking = false;

      // ------------------------------------------------------------
      // Stop pre-start speech recognition
      // ------------------------------------------------------------
      this.stopSpeechDetection();

      // ------------------------------------------------------------
      // Close WebSocket
      // ------------------------------------------------------------
      if (this.socket) {
        try {
          this.socket.close();
        } catch {
          // Already closed
        }

        this.socket = null;
      }

      // ------------------------------------------------------------
      // Show evaluation/loading screen
      // ------------------------------------------------------------
      this.currentScreen = 'evaluating';
      this.isEvaluatingResult = true;

      this.cdr.detectChanges();

      console.log('⏳ Preparing final evaluation...');

      // ------------------------------------------------------------
      // Stop recording and WAIT until video is completely available
      // ------------------------------------------------------------
      if (
        this.videoRecorder &&
        this.videoRecorder.state === 'recording'
      ) {
        await this.stopVideoRecordingAndWait();
      }

      // ------------------------------------------------------------
      // Stop camera/microphone after recording is complete
      // ------------------------------------------------------------
      this.stopAllStreams();

      console.log(
        '🎬 Video recording completely finished.'
      );

      console.log(
        '📦 Recorded video chunks:',
        this.fullVideo.length
      );

      // ------------------------------------------------------------
      // Run final APIs
      // ------------------------------------------------------------
      await this.runFinalEvaluation();

    } catch (error) {

      console.error(
        '❌ Error while finishing JD assessment:',
        error
      );

      this.isEvaluatingResult = false;
      this.isInterviewFinishing = false;

      await Swal.fire({
        icon: 'error',
        title: 'Assessment Completion Failed',
        text: 'We could not complete your assessment. Please try again.',
        confirmButtonText: 'OK',
        allowOutsideClick: false
      });

      return;
    }

    this.isInterviewFinishing = false;
  }

  // private flushPendingTranscript(): void {

  //   if (!this.pendingTranscript.trim()) {
  //     return;
  //   }

  //   this.answer = (
  //     this.answer +
  //     ' ' +
  //     this.pendingTranscript
  //   ).trim();

  //   console.log(
  //     '📝 Final STT flush:',
  //     this.answer
  //   );

  //   this.pendingTranscript = '';

  //   this.cdr.detectChanges();
  // }

  async runFinalEvaluation(): Promise<void> {

    try {

      this.currentScreen = 'evaluating';
      this.isEvaluatingResult = true;

      this.cdr.detectChanges();

      console.log(
        '🚀 Starting final JD evaluation...'
      );

      // ============================================================
      // API 1 - FACE ANALYSIS
      // ============================================================

      console.log(
        '🎭 Step 1/2: Running face analysis...'
      );

      const faceAnalysisResult =
        await this.evaluateFaceAnalysis();

      console.log(
        '✅ Face analysis completed:',
        faceAnalysisResult
      );


      // ============================================================
      // API 2 - OVERALL PERFORMANCE
      // ============================================================

      console.log(
        '📊 Step 2/2: Generating overall JD result...'
      );

      const overallResult =
        await this.evaluateOverallPerformance();

      console.log(
        '✅ Overall JD result completed:',
        overallResult
      );


      // ============================================================
      // COMBINE BOTH RESULTS
      // ============================================================

      const finalResult = {

        ...overallResult,

        emotion_analysis:
          faceAnalysisResult,

        attempted_questions:
          this.assessmentQuestions.length,

        assigned_questions:
          this.assessmentQuestions.length,

        job_description:
          this.jobDescription || ''
      };


      console.log(
        '🎉 FINAL JD RESULT:',
        finalResult
      );


      // ============================================================
      // SHOW RESULT
      // ============================================================

      this.showFinalResult(
        finalResult
      );

      this.assessmentCompleted = true;

    } catch (error) {

      console.error(
        '❌ Final JD evaluation failed:',
        error
      );

      this.isEvaluatingResult = false;

      // Keep the evaluating screen visible
      this.currentScreen = 'evaluating';

      this.cdr.detectChanges();

      await Swal.fire({
        icon: 'error',
        title: 'Evaluation Failed',
        text:
          'We could not complete the face analysis and final assessment evaluation. Please try again.',
        confirmButtonText: 'OK',
        allowOutsideClick: false
      });
    }
  }

  private stopVideoRecordingAndWait(): Promise<void> {
    return new Promise((resolve) => {

      if (
        !this.videoRecorder ||
        this.videoRecorder.state !== 'recording'
      ) {
        resolve();
        return;
      }

      const recorder = this.videoRecorder;

      const originalOnStop = recorder.onstop;

      recorder.onstop = (event: Event) => {

        console.log(
          '🎬 JD video recorder stopped.'
        );

        // Restore original handler if one existed
        if (originalOnStop) {
          try {
            originalOnStop.call(recorder, event);
          } catch (error) {
            console.warn(
              '⚠️ Original recorder onstop handler failed:',
              error
            );
          }
        }

        resolve();
      };

      try {
        recorder.stop();
      } catch (error) {

        console.error(
          '❌ Failed to stop video recorder:',
          error
        );

        resolve();
      }
    });
  }


  // ============================================================
  // FINAL RESULT
  // ============================================================

  showFinalResult(result: any): void {

    console.log(
      '🎯 Showing final JD result:',
      result
    );

    this.finalResponse = result;

    // ------------------------------------------------------------
    // FINAL SCORE
    // ------------------------------------------------------------

    this.finalMarks = Number(
      result?.overall_score ??
      result?.total_score ??
      0
    );

    // ------------------------------------------------------------
    // MAXIMUM SCORE
    // JD assessment = 10 questions × 10 marks = 100
    // ------------------------------------------------------------

    this.overallMarks = 100;

    // ------------------------------------------------------------
    // PERCENTAGE
    // ------------------------------------------------------------

    this.percentageScore = Number(
      result?.percentage ??
      this.finalMarks
    );

    // ------------------------------------------------------------
    // QUESTIONS
    // ------------------------------------------------------------

    this.attemptedQuestions = Number(
      result?.attempted_questions ??
      this.assessmentQuestions.length
    );

    this.assignedQuestions = Number(
      result?.assigned_questions ??
      this.assessmentQuestions.length
    );

    // ------------------------------------------------------------
    // FACE ANALYSIS
    // ------------------------------------------------------------

    this.emotionAnalysis =
      result?.emotion_analysis ?? null;

    // ------------------------------------------------------------
    // JOB DESCRIPTION
    // ------------------------------------------------------------

    this.completedJobDescription =
      result?.job_description ??
      this.jobDescription ??
      '';

    // ------------------------------------------------------------
    // AI FEEDBACK
    // ------------------------------------------------------------

    this.finalStrengths =
      result?.strengths ?? [];

    this.finalImprovements =
      result?.improvements ?? [];

    this.finalSummary =
      result?.summary ?? '';

    // ------------------------------------------------------------
    // SHOW RESULT SCREEN
    // ------------------------------------------------------------

    this.isEvaluatingResult = false;

    this.currentScreen = 'result';

    this.cdr.detectChanges();

    console.log(
      '📊 Final Marks:',
      this.finalMarks,
      '/ 100'
    );

    console.log(
      '📊 Percentage:',
      this.percentageScore
    );

    console.log(
      '🎭 Emotion Analysis:',
      this.emotionAnalysis
    );
  }


  // ============================================================
  // CLEANUP
  // ============================================================

  stopAllStreams(): void {

    console.log(
      '🧹 Cleaning up JD Assessment media...'
    );

    this.stopProctoringPrecheck();
    this.stopLiveProctoring();


    clearInterval(
      this.preCheckInterval
    );

    clearInterval(
      this.interval
    );


    if (this.silenceTimer) {

      clearTimeout(
        this.silenceTimer
      );

      this.silenceTimer = null;

    }


    this.stopSpeechDetection();


    /*
     * Stop audio processing.
     */
    if (this.streamProcessor) {

      this.streamProcessor.onaudioprocess =
        null;

      try {
        this.streamProcessor.disconnect();
      } catch {}

    }


    if (this.streamSource) {

      try {
        this.streamSource.disconnect();
      } catch {}

    }


    if (this.streamGain) {

      try {
        this.streamGain.disconnect();
      } catch {}

    }


    if (this.audioContext) {

      try {

        if (
          this.audioContext.state !==
          'closed'
        ) {

          this.audioContext.close();

        }

      } catch {}

    }


    /*
     * Stop camera/microphone tracks.
     */
    if (this.combinedStream) {

      this.combinedStream
        .getTracks()
        .forEach(track => {

          track.stop();

        });

    }


    /*
     * In case video/audio were created
     * independently.
     */
    if (
      this.videoStream &&
      this.videoStream !==
        this.combinedStream
    ) {

      this.videoStream
        .getTracks()
        .forEach(track => {

          track.stop();

        });

    }


    if (
      this.audioStream &&
      this.audioStream !==
        this.combinedStream
    ) {

      this.audioStream
        .getTracks()
        .forEach(track => {

          track.stop();

        });

    }


    this.videoStream = null;

    this.audioStream = null;

    this.combinedStream = null;


    if (this._videoRef) {

      this._videoRef.nativeElement.srcObject =
        null;

    }


    this.audioLevel = 0;


    console.log(
      '✅ JD Assessment media cleanup complete'
    );

  }

  // ============================================================
// STOP PRE-CHECK AUDIO COMPLETELY
// ============================================================

async stopPrecheckAudio(): Promise<void> {

  console.log(
    '🛑 Stopping pre-check audio...'
  );


  // ============================================================
  // STOP AUDIO METER
  // ============================================================

  if (this.audioMeterAnimationId) {

    cancelAnimationFrame(
      this.audioMeterAnimationId
    );

    this.audioMeterAnimationId = null;

  }


  // ============================================================
  // STOP AUDIO PROCESSING
  // ============================================================

  try {

    if (this.streamProcessor) {

      this.streamProcessor.onaudioprocess = null;

      this.streamProcessor.disconnect();

    }

    if (this.streamSource) {

      this.streamSource.disconnect();

    }

    if (this.streamGain) {

      this.streamGain.disconnect();

    }

  } catch (error) {

    console.warn(
      '⚠️ Audio node disconnect warning:',
      error
    );

  }


  // ============================================================
  // CLOSE AUDIO CONTEXT
  // ============================================================

  if (
    this.audioContext &&
    this.audioContext.state !== 'closed'
  ) {

    try {

      await this.audioContext.close();

      console.log(
        '🔇 AudioContext closed.'
      );

    } catch (error) {

      console.warn(
        '⚠️ AudioContext close warning:',
        error
      );

    }

  }


  // ============================================================
  // IMPORTANT
  //
  // DO NOT SET THESE TO NULL
  //
  // Your properties are currently declared as:
  //
  // streamProcessor: ScriptProcessorNode;
  // streamSource: MediaStreamAudioSourceNode;
  // streamGain: GainNode;
  // audioContext: AudioContext;
  //
  // startAudioStreaming() creates fresh instances anyway.
  // ============================================================


  // ============================================================
  // STOP PRE-START SPEECH RECOGNITION
  // ============================================================

  try {

    if (this.speechRecognitionInstance) {

      this.speechRecognitionInstance.stop();

    }

  } catch (error) {

    console.warn(
      '⚠️ Speech recognition stop warning:',
      error
    );

  }

  this.speechRecognitionInstance = null;


  // ============================================================
  // DISABLE PRE-CHECK LISTENER
  // ============================================================

  this.isOkListenerActive = false;


  // ============================================================
  // CLOSE PRE-CHECK SPEECH WEBSOCKET
  //
  // IMPORTANT:
  // Do NOT close this.socket.
  //
  // this.socket is reserved for the actual assessment.
  // ============================================================

  if (
    this.preCheckSpeechSocket &&
    (
      this.preCheckSpeechSocket.readyState === WebSocket.OPEN ||
      this.preCheckSpeechSocket.readyState === WebSocket.CONNECTING
    )
  ) {

    console.log(
      '🛑 Closing pre-check Speech WebSocket...'
    );

    try {

      this.preCheckSpeechSocket.close(
        1000,
        'Pre-check completed'
      );

    } catch (error) {

      console.warn(
        '⚠️ Pre-check WebSocket close warning:',
        error
      );

    }

  }


  // ============================================================
  // CLEAR PRE-CHECK SOCKET STATE
  // ============================================================

  this.preCheckSpeechSocket = null;

  this.preCheckSpeechSocketActive = false;

  this.isSocketReady = false;


  // ============================================================
  // STOP PRE-CHECK MICROPHONE TRACKS
  // ============================================================

  if (this.audioStream) {

    this.audioStream
      .getAudioTracks()
      .forEach((track: MediaStreamTrack) => {

        track.stop();

      });

    this.audioStream = null;

  }


  // ============================================================
  // FINAL LOG
  // ============================================================

  console.log(
    '🔇 Pre-check microphone stopped.'
  );

  console.log(
    '🔌 Pre-check Speech WebSocket closed.');

}

  // ============================================================
  // DASHBOARD / EXIT
  // ============================================================

  goToDashboard(): void {

    this.router.navigate(['']);

  }

  // generateFinalJdAssessmentResult(): void {
  //   if (!this.attemptId) {
  //     console.error('❌ Attempt ID is missing.');
  //     return;
  //   }

  //   this.isEvaluatingResult = true;

  //   console.log(
  //     '📊 Generating Final JD Assessment Result:',
  //     this.attemptId
  //   );

  //   this.http.post<any>(
  //     `${environment.apiBaseUrl}/jd/assessment/generate-final-result/${this.attemptId}`,
  //     {}
  //   ).subscribe({

  //     next: (res) => {
  //       console.log(
  //         '✅ Final JD Result Generated',
  //         res
  //       );

  //       this.showFinalResult(res);
  //     },

  //     error: (err) => {
  //       console.error(
  //         '❌ Failed To Generate Final JD Result',
  //         err
  //       );

  //       this.isEvaluatingResult = false;
  //     }

  //   });
  // }

  private async evaluateFaceAnalysis(): Promise<any> {

    if (!this.fullVideo || this.fullVideo.length === 0) {

      console.error(
        '❌ No recorded video available for face analysis.'
      );

      throw new Error(
        'Recorded video is empty. Face analysis cannot be performed.'
      );
    }

    console.log(
      '🎭 Starting JD face analysis...'
    );

    // ------------------------------------------------------------
    // Create final video blob
    // ------------------------------------------------------------

    const videoBlob = new Blob(
      this.fullVideo,
      {
        type: 'video/webm'
      }
    );

    console.log(
      '🎥 Final video size:',
      videoBlob.size,
      'bytes'
    );

    if (videoBlob.size === 0) {

      throw new Error(
        'Recorded video is empty.'
      );
    }

    // ------------------------------------------------------------
    // Prepare multipart form
    // ------------------------------------------------------------

    const formData = new FormData();

    formData.append(
      'file',
      videoBlob,
      `jd-assessment-${this.attemptId || 'attempt'}.webm`
    );

    console.log(
      '⬆ Sending video to face-analysis API...'
    );

    try {

      const response = await firstValueFrom(
        this.http.post<any>(
          `${environment.videoApiBaseUrl}/analyze-video`,
          formData
        )
      );

      // ----------------------------------------------------------
      // IMPORTANT DEBUG
      // ----------------------------------------------------------

      console.log(
        '🎭 RAW FACE ANALYSIS RESPONSE:',
        response
      );

      console.log(
        '🎭 FACE ANALYSIS RESPONSE JSON:',
        JSON.stringify(response, null, 2)
      );

      // ----------------------------------------------------------
      // Validate response
      // ----------------------------------------------------------

      if (
        response === null ||
        response === undefined ||
        response === ''
      ) {

        throw new Error(
          'Face analysis API returned an empty response.'
        );
      }

      // ----------------------------------------------------------
      // Calculate UI metrics
      // ----------------------------------------------------------

      const calculatedAnalysis =
        this.calculateScores(response);

      console.log(
        '🎭 CALCULATED FACE ANALYSIS:',
        calculatedAnalysis
      );

      // Store calculated result for UI
      this.emotionAnalysis =
        calculatedAnalysis;

      this.cdr.detectChanges();

      return calculatedAnalysis;

    } catch (error) {

      console.error(
        '❌ JD Face Analysis Failed:',
        error
      );

      throw error;
    }
  }

  private calculateScores(raw: any): any {

    if (!raw) {
      throw new Error(
        'Face analysis returned empty data.'
      );
    }

    console.log(
      '📊 Calculating emotion metrics from:',
      raw
    );

    // ============================================================
    // RAW FRAME COUNTS
    // ============================================================

    const total =
      Number(raw.total_analyzed_frames) || 1;

    const happy =
      Number(raw.happy_frames) || 0;

    const neutral =
      Number(raw.neutral_frames) || 0;

    const sad =
      Number(raw.sad_frames) || 0;

    const angry =
      Number(raw.angry_frames) || 0;

    const fear =
      Number(raw.fear_frames) || 0;

    const disgust =
      Number(raw.disgust_frames) || 0;

    const surprise =
      Number(raw.surprise_frames) || 0;


    // ============================================================
    // EMOTION RATIOS
    // ============================================================

    const happyR =
      happy / total;

    const neutralR =
      neutral / total;

    const sadR =
      sad / total;

    const angryR =
      angry / total;

    const fearR =
      fear / total;

    const disgustR =
      disgust / total;

    const surpriseR =
      surprise / total;


    // ============================================================
    // POSITIVE / NEGATIVE EMOTION
    // ============================================================

    const positiveR =
      happyR +
      surpriseR * 0.6;

    const negativeR =
      sadR +
      angryR * 1.2 +
      fearR * 1.0 +
      disgustR * 0.8;


    // ============================================================
    // CONFIDENCE
    // ============================================================

    const confidence =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            50 +
            positiveR * 50 +
            neutralR * 20 -
            negativeR * 60
          )
        )
      );


    // ============================================================
    // ANSWER QUALITY
    // ============================================================

    const answer_quality =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            45 +
            neutralR * 30 +
            positiveR * 45 -
            negativeR * 50
          )
        )
      );


    // ============================================================
    // ENGAGEMENT
    // ============================================================

    const engagement =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            25 +
            positiveR * 70 +
            neutralR * 15 -
            negativeR * 40
          )
        )
      );


    // ============================================================
    // EYE CONTACT
    // ============================================================

    const eye_contact =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            40 +
            neutralR * 55 +
            positiveR * 35 -
            negativeR * 60
          )
        )
      );


    // ============================================================
    // BODY LANGUAGE
    // ============================================================

    const body_language =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            30 +
            neutralR * 40 +
            positiveR * 50 -
            negativeR * 55
          )
        )
      );


    // ============================================================
    // CLARITY
    // ============================================================

    const clarity =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            40 +
            neutralR * 45 +
            positiveR * 40 -
            negativeR * 45
          )
        )
      );


    // ============================================================
    // ENERGY LEVEL
    // ============================================================

    const energy_level =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            20 +
            positiveR * 75 +
            neutralR * 15 -
            negativeR * 30
          )
        )
      );


    // ============================================================
    // CALMNESS
    // ============================================================

    const calmness =
      Math.round(
        Math.min(
          100,
          Math.max(
            0,
            30 +
            neutralR * 65 +
            positiveR * 25 -
            negativeR * 80
          )
        )
      );


    // ============================================================
    // COMMUNICATION
    // ============================================================

    const communication =
      Math.round(
        (clarity + body_language) / 2
      );


    // ============================================================
    // NERVOUSNESS
    // ============================================================

    const nervousWeightSum =
      1.4 + 1.0 + 1.2 + 0.8;

    const rawNervousness =
      Math.round(
        (
          (
            fearR * 1.4 +
            sadR * 1.0 +
            angryR * 1.2 +
            disgustR * 0.8
          )
          /
          nervousWeightSum
        ) * 100
      );


    // ============================================================
    // SAMPLE CONFIDENCE
    // ============================================================

    const minReliableFrames = 15;

    const sampleConfidence =
      Math.min(
        1,
        total / minReliableFrames
      );

    const baselineNervousness = 15;

    const sampledNervousness =
      Math.round(
        rawNervousness * sampleConfidence +
        baselineNervousness *
        (1 - sampleConfidence)
      );


    // ============================================================
    // COMPOSURE
    // ============================================================

    const composure =
      (communication + confidence) / 2;

    const composureReduction =
      Math.round(
        composure / 4
      );

    const nervousness =
      Math.max(
        5,
        Math.min(
          100,
          sampledNervousness -
          composureReduction
        )
      );


    // ============================================================
    // OVERALL FACE SCORE
    // ============================================================

    const overall_score =
      Math.max(
        0,
        Math.min(
          100,
          Math.round(
            confidence * 0.20 +
            answer_quality * 0.18 +
            engagement * 0.14 +
            eye_contact * 0.13 +
            body_language * 0.10 +
            clarity * 0.12 +
            energy_level * 0.07 +
            communication * 0.22 +
            calmness * 0.06 -
            nervousness * 0.08
          )
        )
      );


    // ============================================================
    // RETURN ORIGINAL + CALCULATED DATA
    // ============================================================

    return {

      ...raw,

      confidence,

      nervousness,

      answer_quality,

      engagement,

      eye_contact,

      body_language,

      communication,

      clarity,

      energy_level,

      calmness,

      overall_score
    };
  }

  private async evaluateOverallPerformance(): Promise<any> {

    if (!this.attemptId) {
      throw new Error(
        'Attempt ID is missing. Cannot generate final result.'
      );
    }

    console.log(
      '📊 Generating JD overall performance...',
      this.attemptId
    );

    try {

      const response = await firstValueFrom(
        this.http.post<any>(
          `${environment.apiBaseUrl}/jd/assessment/generate-final-result/${this.attemptId}`,
          {}
        )
      );

      console.log(
        '✅ JD Overall Performance Result:',
        response
      );

      return response;

    } catch (error) {

      console.error(
        '❌ JD Overall Performance Failed:',
        error
      );

      throw error;
    }
  }

  // ============================================================
// CAPTURE CURRENT CAMERA FRAME
// ============================================================

private captureProctoringFrame(): Blob | null {

  const video =
    this._videoRef?.nativeElement;

  if (!video) {
    console.warn(
      '⚠️ Proctoring video element not available.'
    );

    return null;
  }

  if (
    video.readyState <
    HTMLMediaElement.HAVE_CURRENT_DATA
  ) {
    console.warn(
      '⚠️ Camera video is not ready yet.'
    );

    return null;
  }

  if (
    !video.videoWidth ||
    !video.videoHeight
  ) {
    console.warn(
      '⚠️ Camera dimensions unavailable.'
    );

    return null;
  }

  if (!this.proctoringCanvas) {

    this.proctoringCanvas =
      document.createElement('canvas');
  }

  const canvas =
    this.proctoringCanvas;

  canvas.width =
    video.videoWidth;

  canvas.height =
    video.videoHeight;

  const context =
    canvas.getContext('2d');

  if (!context) {
    console.error(
      '❌ Could not create canvas context.'
    );

    return null;
  }

  context.drawImage(
    video,
    0,
    0,
    canvas.width,
    canvas.height
  );

  // JPEG keeps request size reasonably small.
  const dataUrl =
    canvas.toDataURL(
      'image/jpeg',
      0.75
    );

  const base64 =
    dataUrl.split(',')[1];

  if (!base64) {
    return null;
  }

  const binary =
    atob(base64);

  const bytes =
    new Uint8Array(
      binary.length
    );

  for (
    let i = 0;
    i < binary.length;
    i++
  ) {
    bytes[i] =
      binary.charCodeAt(i);
  }

  return new Blob(
    [bytes],
    {
      type: 'image/jpeg'
    }
  );
}

// ============================================================
// BUILD PRE-CHECK CANDIDATE ALERTS
// ============================================================

private buildProctoringPrecheckAlerts(
  checks: any,
  backendMessage?: string
): void {

  const alerts: string[] = [];

  // ----------------------------------------------------------
  // FACE NOT DETECTED
  // ----------------------------------------------------------

  if (checks?.face_detected === false) {

    alerts.push(
      'Please make sure your face is clearly visible inside the camera frame.'
    );
  }

  // ----------------------------------------------------------
  // MULTIPLE FACES
  // ----------------------------------------------------------

  if (checks?.single_face === false) {

    alerts.push(
      'Only one person should be visible in the camera.'
    );
  }

  // ----------------------------------------------------------
  // FACE TOO FAR / TOO SMALL
  // ----------------------------------------------------------

  if (checks?.face_size_ok === false) {

    alerts.push(
      'Please move closer to the camera so your face is clearly visible.'
    );
  }

  // ----------------------------------------------------------
  // LOOKING AWAY
  // ----------------------------------------------------------

  if (checks?.looking_at_camera === false) {

    alerts.push(
      'Please look directly at the camera.'
    );
  }

  // ----------------------------------------------------------
  // PHONE DETECTED
  // ----------------------------------------------------------

  if (checks?.no_phone === false) {

    alerts.push(
      'Please remove your mobile phone from the camera view.'
    );
  }

  // ----------------------------------------------------------
  // EXTRA PERSON
  // ----------------------------------------------------------

  if (checks?.no_extra_person === false) {

    alerts.push(
      'Only the candidate should be visible in the camera.'
    );
  }

  // ----------------------------------------------------------
  // FALLBACK BACKEND MESSAGE
  // ----------------------------------------------------------

  if (
    alerts.length === 0 &&
    backendMessage &&
    backendMessage.trim()
  ) {

    alerts.push(
      backendMessage
    );
  }

  // ----------------------------------------------------------
  // UPDATE STATE
  // ----------------------------------------------------------

  this.proctoringPrecheckAlerts =
    alerts;

  this.proctoringPrecheckHasWarnings =
    alerts.length > 0;
}

// ============================================================
// START PROCTORING PRE-CHECK
// ============================================================

private startProctoringPrecheck(): void {

  this.stopProctoringPrecheck();

  console.log(
    '🛡️ Starting AI proctoring pre-check...'
  );

  // First check immediately
  void this.runProctoringPrecheck();

  this.proctoringPrecheckInterval =
    window.setInterval(() => {

      if (
        this.assessmentStarted ||
        this.assessmentCompleted
      ) {
        return;
      }

      void this.runProctoringPrecheck();

    }, this.PROCTORING_PRECHECK_INTERVAL_MS);
}

// ============================================================
// STOP PROCTORING PRE-CHECK
// ============================================================

// ============================================================
// CALL BACKEND PROCTORING PRE-CHECK
// ============================================================

private async runProctoringPrecheck(): Promise<void> {

  if (
    this.assessmentStarted ||
    this.assessmentCompleted
  ) {
    return;
  }

  if (
    this.proctoringPrecheckRunning
  ) {
    return;
  }

  const frame =
    this.captureProctoringFrame();

  if (!frame) {
    return;
  }

  this.proctoringPrecheckRunning =
    true;

  try {

    const formData =
      new FormData();

    formData.append(
      'file',
      frame,
      'precheck.jpg'
    );

    const response =
      await firstValueFrom(
        this.http.post<any>(
          `${environment.apiBaseUrl}/api/proctoring/precheck`,
          formData
        )
      );

    // --------------------------------------------------------
    // BACKEND RESPONSE FAILED
    // --------------------------------------------------------

    if (!response?.success) {

      this.proctoringPrecheckPassed =
        false;

      this.proctoringPrecheckChecks = {
        face_detected: false,
        single_face: false,
        face_size_ok: false,
        looking_at_camera: false,
        no_phone: false,
        no_extra_person: false
      };

      this.proctoringPrecheckAlerts = [
        'Unable to complete the camera security check. Please make sure your camera is working.'
      ];

      this.proctoringPrecheckHasWarnings =
        true;

      this.proctoringPrecheckMessage =
        'Unable to complete camera security check.';

      this.cdr.detectChanges();

      return;
    }

    // --------------------------------------------------------
    // STORE BACKEND RESULT
    // --------------------------------------------------------

    this.proctoringPrecheckPassed =
      Boolean(
        response.precheck_passed
      );

    this.proctoringPrecheckChecks =
      response.checks || {};

    this.proctoringPrecheckAnalysis =
      response.analysis || null;

    this.proctoringPrecheckMessage =
      response.message ||
      (
        this.proctoringPrecheckPassed
          ? 'All camera and environment checks passed.'
          : 'Please correct the camera issues before continuing.'
      );

    // --------------------------------------------------------
    // BUILD CANDIDATE-FACING ALERTS
    // --------------------------------------------------------

    this.buildProctoringPrecheckAlerts(
      this.proctoringPrecheckChecks,
      this.proctoringPrecheckMessage
    );

    // --------------------------------------------------------
    // PASSED
    // --------------------------------------------------------

    if (
      this.proctoringPrecheckPassed
    ) {

      this.proctoringPrecheckAlerts =
        [];

      this.proctoringPrecheckHasWarnings =
        false;

      console.log(
        '✅ PROCTORING PRE-CHECK PASSED'
      );

    }

    // --------------------------------------------------------
    // FAILED
    // --------------------------------------------------------

    else {

      // DO NOT use console.warn here.
      //
      // The candidate-facing UI will show
      // the actual reason.

      console.log(
        'ℹ️ Proctoring pre-check requires correction.'
      );
    }

    // --------------------------------------------------------
    // ANGULAR CHANGE DETECTION
    // --------------------------------------------------------

    this.cdr.detectChanges();

  }

  catch (error) {

    console.error(
      '❌ Proctoring pre-check request failed:',
      error
    );

    this.proctoringPrecheckPassed =
      false;

    this.proctoringPrecheckHasWarnings =
      true;

    this.proctoringPrecheckAlerts = [
      'Camera security verification could not be completed. Please check your camera and try again.'
    ];

    this.proctoringPrecheckMessage =
      'Camera security check failed. Please try again.';

    this.cdr.detectChanges();

  }

  finally {

    this.proctoringPrecheckRunning =
      false;
  }
}


private stopProctoringPrecheck(): void {

  if (
    this.proctoringPrecheckInterval
  ) {

    clearInterval(
      this.proctoringPrecheckInterval
    );

    this.proctoringPrecheckInterval =
      null;
  }

  this.proctoringPrecheckRunning =
    false;
}

// ============================================================
// START LIVE PROCTORING
// ============================================================

private startLiveProctoring(): void {

  this.stopLiveProctoring();

  if (
    !this.videoStream ||
    !this._videoRef
  ) {

    console.warn(
      '⚠️ Cannot start live proctoring: camera unavailable.'
    );

    return;
  }

  console.log(
    '🛡️ Starting live AI proctoring...'
  );

  this.proctoringLiveActive =
    true;

  this.proctoringFrameInterval =
    window.setInterval(() => {

      if (
        !this.assessmentStarted ||
        this.assessmentCompleted ||
        !this.proctoringLiveActive
      ) {
        return;
      }

      void this.runLiveProctoringFrame();

    }, this.PROCTORING_INTERVAL_MS);

  // Analyze first frame immediately
  void this.runLiveProctoringFrame();
}

// ============================================================
// LIVE PROCTORING FRAME
// ============================================================

private async runLiveProctoringFrame(): Promise<void> {

  if (
    !this.assessmentStarted ||
    this.assessmentCompleted
  ) {
    return;
  }

  if (
    this.proctoringRequestInProgress
  ) {
    return;
  }

  const frame =
    this.captureProctoringFrame();

  if (!frame) {
    return;
  }

  this.proctoringRequestInProgress =
    true;

  try {

    const formData =
      new FormData();

    formData.append(
      'file',
      frame,
      'proctoring-frame.jpg'
    );

    const result =
      await firstValueFrom(
        this.http.post<any>(
          `${environment.apiBaseUrl}/api/proctoring/check-frame`,
          formData
        )
      );

    if (!result?.success) {
      return;
    }

    this.lastProctoringResult =
      result;

    this.processProctoringResult(
      result
    );

  } catch (error) {

    console.error(
      '❌ Live proctoring frame failed:',
      error
    );

  } finally {

    this.proctoringRequestInProgress =
      false;
  }
}

// ============================================================
// PROCESS PROCTORING RESULT
// ============================================================

private processProctoringResult(
  result: any
): void {

  const now = Date.now();

  const activeViolations =
    new Set<string>();

  // ----------------------------------------------------------
  // FACE MISSING
  // ----------------------------------------------------------

  if (
    result.face_count === 0
  ) {

    activeViolations.add(
      'FACE_NOT_VISIBLE'
    );

  }

  // ----------------------------------------------------------
  // MULTIPLE FACES
  // ----------------------------------------------------------

  if (
    Number(result.face_count) > 1
  ) {

    activeViolations.add(
      'MULTIPLE_FACES'
    );

  }

  // ----------------------------------------------------------
  // MULTIPLE PERSONS
  // ----------------------------------------------------------

  if (
    Number(result.person_count) > 1
  ) {

    activeViolations.add(
      'MULTIPLE_PERSONS'
    );

  }

  // ----------------------------------------------------------
  // PHONE
  // ----------------------------------------------------------

  if (
    result.phone_detected
  ) {

    activeViolations.add(
      'PHONE_DETECTED'
    );

  }

  // ----------------------------------------------------------
  // LOOKING AWAY
  // ----------------------------------------------------------

  if (
    result.looking_away
  ) {

    activeViolations.add(
      'LOOKING_AWAY'
    );

  }

  // ----------------------------------------------------------
  // EYE GAZE AWAY
  // ----------------------------------------------------------

  if (
    result.eye_gaze?.looking_away
  ) {

    activeViolations.add(
      'EYE_GAZE_AWAY'
    );

  }

  // ----------------------------------------------------------
  // FACE TOO SMALL
  // ----------------------------------------------------------

  if (
    result.face_too_small
  ) {

    activeViolations.add(
      'FACE_TOO_FAR'
    );

  }

  // ==========================================================
  // TRACK ACTIVE VIOLATIONS
  // ==========================================================

  activeViolations.forEach(
    (code: string) => {

      const existing =
        this.proctoringViolationState[
          code
        ];

      // ------------------------------------------------------
      // NEW VIOLATION
      // ------------------------------------------------------

      if (!existing) {

        this.proctoringViolationState[
          code
        ] = {

          firstSeen: now,

          lastSeen: now,

          alerted: false

        };

        return;
      }

      // ------------------------------------------------------
      // UPDATE EXISTING VIOLATION
      // ------------------------------------------------------

      existing.lastSeen =
        now;

      // ------------------------------------------------------
      // PERSISTENT VIOLATION
      // ------------------------------------------------------

      if (
        !existing.alerted &&
        (
          now -
          existing.firstSeen
        ) >=
        this.PROCTORING_VIOLATION_DURATION
      ) {

        existing.alerted =
          true;

        this.raiseProctoringAlert(
          code,
          result
        );

      }

    }
  );

  // ==========================================================
  // REMOVE RESOLVED VIOLATIONS
  // ==========================================================

  Object.keys(
    this.proctoringViolationState
  ).forEach(
    (code: string) => {

      // Violation no longer detected
      if (
        !activeViolations.has(code)
      ) {

        // Remove tracking state
        delete this.proctoringViolationState[
          code
        ];

        // Remove alert from UI
        this.proctoringAlerts =
          this.proctoringAlerts.filter(
            (alert: any) =>
              alert.code !== code
          );

      }

    }
  );

  // ==========================================================
  // CURRENT SEVERITY
  // ==========================================================

  this.proctoringSeverity =
    result.severity ||
    'NORMAL';

  // ==========================================================
  // UPDATE UI
  // ==========================================================

  this.ngZone.run(() => {

    this.cdr.detectChanges();

  });

}
// ============================================================
// RAISE PROCTORING ALERT
// ============================================================

private raiseProctoringAlert(
  code: string,
  result: any
): void {

  const messages: {
    [key: string]: string;
  } = {

    FACE_NOT_VISIBLE:
      'Your face is not visible. Please remain in front of the camera.',

    MULTIPLE_FACES:
      'Multiple faces were detected. Only the candidate should be visible.',

    MULTIPLE_PERSONS:
      'More than one person was detected in the camera view.',

    PHONE_DETECTED:
      'A mobile phone was detected in the camera view.',

    LOOKING_AWAY:
      'You appear to be looking away from the screen.',

    EYE_GAZE_AWAY:
      'Please keep your eyes focused toward the screen.',

    FACE_TOO_FAR:
      'Please move closer to the camera.'
  };

  const message =
    messages[code] ||
    'A proctoring issue was detected.';

  // console.warn(
  //   `🚨 PROCTORING ALERT [${code}]:`,
  //   message
  // );

  // Prevent duplicate visible alerts
  const alreadyShown =
    this.proctoringAlerts.some(
      alert =>
        alert.code === code &&
        !alert.resolved
    );

  if (alreadyShown) {
    return;
  }

  this.proctoringAlerts.push({

    code,

    message,

    severity:
      result?.severity ||
      'WARNING',

    timestamp:
      new Date(),

    resolved:
      false

  });

  // ----------------------------------------------------------
  // UI ALERT
  // ----------------------------------------------------------

  this.ngZone.run(() => {

    this.cdr.detectChanges();

  });
}

// ============================================================
// STOP LIVE PROCTORING
// ============================================================

private stopLiveProctoring(): void {

  if (
    this.proctoringFrameInterval
  ) {

    clearInterval(
      this.proctoringFrameInterval
    );

    this.proctoringFrameInterval =
      null;
  }

  this.proctoringLiveActive =
    false;

  this.proctoringRequestInProgress =
    false;

  this.proctoringViolationState =
    {};

  console.log(
    '🛡️ Live AI proctoring stopped.'
  );
}

// ============================================================
// STOP PRE-CHECK CAMERA TRACK
// ============================================================

private stopPrecheckCamera(): void {

  if (!this.videoStream) {
    return;
  }

  console.log(
    '📷 Stopping pre-check camera track...'
  );

  this.videoStream
    .getVideoTracks()
    .forEach(
      (track: MediaStreamTrack) => {

        try {
          track.stop();
        } catch {}
      }
    );
}

trackByProctoringAlert(
  index: number,
  alert: any
): string {

  return (
    `${alert.code}-${alert.timestamp?.getTime?.() || index}`
  );
}

// ============================================================
// AUTO SCROLL LIVE TRANSCRIPT
// ============================================================

private scrollTranscriptToBottom(): void {

  setTimeout(() => {

    const element =
      this.transcriptBox?.nativeElement;

    if (!element) {
      return;
    }

    element.scrollTop =
      element.scrollHeight;

  }, 0);
}

}

