import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AttemptQuestion,
  AttemptSummary,
  Candidate,
  JdReview,
  ReviewPageService
} from '../../services/review-page.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-review-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './review-page.component.html',
  styleUrl: './review-page.component.css'
})
export class ReviewPageComponent implements OnInit {

  // ==========================================================
  // JD LIST
  // ==========================================================

  jdList: JdReview[] = [];
  loadingJdList = false;

  // ==========================================================
  // CANDIDATE LIST (per selected JD)
  // ==========================================================

  showDetails = false;
  selectedJdNo = '';
  selectedJd: JdReview | null = null;
  candidates: Candidate[] = [];
  loadingCandidates = false;

  // ==========================================================
  // ATTEMPTS (per selected candidate)
  // ==========================================================

  showAttempts = false;
  attempts: AttemptSummary[] = [];
  loadingAttempts = false;
  currentCandidate: Candidate | null = null;

  // ==========================================================
  // QUESTIONS (per selected attempt)
  // ==========================================================

  showQuestions = false;
  questions: AttemptQuestion[] = [];
  loadingQuestions = false;
  currentAttemptNo: number | null = null;

  constructor(private reviewService: ReviewPageService,  private router: Router) {}

  ngOnInit(): void {
    this.loadJdList();
  }

  // ==========================================================
  // LOAD JD SUMMARY LIST
  // ==========================================================

  loadJdList(): void {
    this.loadingJdList = true;
    this.reviewService.getJdSummary().subscribe({
      next: (data) => {
        this.jdList = data;
        this.loadingJdList = false;
      },
      error: (err) => {
        console.error('Failed to load JD review summary', err);
        this.loadingJdList = false;
      }
    });
  }

  // ==========================================================
  // VIEW A JD -> LOAD ITS CANDIDATES
  // ==========================================================

  onView(item: JdReview): void {
    this.selectedJdNo = item.jdNo;
    this.selectedJd = item;
    this.showDetails = true;
    this.loadCandidates(item.assessment_id);
  }

  loadCandidates(assessmentId: number): void {
    this.loadingCandidates = true;
    this.candidates = [];

    this.reviewService.getJdCandidates(assessmentId).subscribe({
      next: (data) => {
        this.candidates = data;
        this.loadingCandidates = false;
      },
      error: (err) => {
        console.error('Failed to load candidates', err);
        this.loadingCandidates = false;
      }
    });
  }

  // ==========================================================
  // TOGGLE CANDIDATE STOP / CONTINUE
  // ==========================================================
onToggleStatus(c: Candidate): void {

  const isCurrentlyActive =
    c.status === 'active' || c.status === 'in_progress';

  const newStatus = isCurrentlyActive ? 'stopped' : 'active';

  const previousStatus = c.status;

  // Optimistic UI update
  c.status = newStatus;
  

  this.reviewService.updateCandidateStatus(c.scheduleId, c.candidateId, newStatus).subscribe({
    next: (res) => {
      console.log(`Candidate ${c.candidateId} status updated to: ${newStatus}`);
    },
    error: (err) => {
      console.error('Failed to update status', err);
      // Roll back UI on failure
      c.status = previousStatus;
      alert('Failed to update status. Please try again.');
    }
  });
}

  // ==========================================================
  // VIEW A CANDIDATE -> LOAD THEIR ATTEMPTS
  // ==========================================================

  onViewCandidate(c: Candidate): void {
  if (!this.selectedJd) return;

  this.currentCandidate = c;
  this.showAttempts = true;
  this.loadingAttempts = true;
  this.attempts = [];

  this.reviewService.getCandidateAttempts(this.selectedJd.assessment_id, c.candidateId).subscribe({
    next: (data) => {
      this.attempts = data;
      this.loadingAttempts = false;
    },
    error: (err) => {
      console.error('Failed to load attempts', err);
      this.loadingAttempts = false;
    }
  });
}
  // onViewCandidate(c: Candidate): void {
  //   if (!this.selectedJd) return;

  //   this.currentCandidate = c;
  //   this.showAttempts = true;
  //   this.loadingAttempts = true;
  //   this.attempts = [];

  //   this.reviewService.getCandidateAttempts(this.selectedJd.assessment_id, c.candidateId).subscribe({
  //     next: (data) => {
  //       this.attempts = data;
  //       this.loadingAttempts = false;
  //     },
  //     error: (err) => {
  //       console.error('Failed to load attempts', err);
  //       this.loadingAttempts = false;
  //     }
  //   });
  // }

  // ==========================================================
  // REVIEW A SPECIFIC ATTEMPT -> LOAD ITS QUESTIONS
  // ==========================================================

  onReviewAttempt(attempt: AttemptSummary): void {
    this.currentAttemptNo = attempt.attemptNo;
    this.showQuestions = true;
    this.loadingQuestions = true;
    this.questions = [];

    this.reviewService.getAttemptQuestions(attempt.scheduleId, attempt.candidateId, attempt.attemptNo).subscribe({
      next: (data) => {
        this.questions = data;
        this.loadingQuestions = false;
      },
      error: (err) => {
        console.error('Failed to load questions', err);
        this.loadingQuestions = false;
      }
    });
  }

  // ==========================================================
  // CLOSE / BACK HANDLERS
  // ==========================================================

  goBack(): void {
    this.showDetails = false;
    this.selectedJdNo = '';
    this.selectedJd = null;
    this.candidates = [];
  }

  closeAttempts(): void {
    this.showAttempts = false;
    this.attempts = [];
    this.currentCandidate = null;
  }

  closeQuestions(): void {
    this.showQuestions = false;
    this.questions = [];
    this.currentAttemptNo = null;
  }

   backToCommittee() {
    
      this.router.navigate(['/CommitteeDashboard']);
    
  }
   logout() {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.clear();
      this.router.navigate(['/']);
    }
  }
}