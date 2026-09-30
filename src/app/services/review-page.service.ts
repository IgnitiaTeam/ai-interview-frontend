import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment.service';
// import { environment } from '../../environments/environment.service';

export interface JdReview {
  sNo: number;
  jdNo: string;
  jdDescription: string | null;
  candidatesAttempted: number;
  avgScore: number | null;
  minScore: number | null;
  maxScore: number | null;
  assessment_id: number;
}

export interface Candidate {
  sNo: number;
  candidateId: number;
  scheduleId: number; 
  name: string;
  email: string;
  noOfAttempts: number;
  status: string | null;
  score: number | null;
}
export interface AttemptSummary {
  sNo: number;
  attemptNo: number;
  minScore: number | null;
  maxScore: number | null;
  avgScore: number | null;
  candidateId: number;
  scheduleId: number;
}

export interface AttemptQuestion {
  questionNo: number;
  questionText: string;
  expectedAnswer: string | null;
  answerText: string | null;
  aiAssessment: string | null;
  aiScore: number | null;
}

@Injectable({ providedIn: 'root' })
export class ReviewPageService {
  constructor(private http: HttpClient) {}

  getJdSummary(): Observable<JdReview[]> {
    return this.http.get<JdReview[]>(`${environment.apiBaseUrl}/api/jd-review/summary`);
  }

  getJdCandidates(scheduleId: number): Observable<Candidate[]> {
  return this.http.get<Candidate[]>(`${environment.apiBaseUrl}/api/jd-review/candidates/${scheduleId}`);
}
// add inside the service class:

// getCandidateAttempts(scheduleId: number, candidateId: number): Observable<AttemptSummary[]> {
//   return this.http.get<AttemptSummary[]>(
//     `${environment.apiBaseUrl}/api/jd-review/candidate/${scheduleId}/${candidateId}/attempts`
//   );
// }
getCandidateAttempts(jdId: number, candidateId: number): Observable<AttemptSummary[]> {
  return this.http.get<AttemptSummary[]>(
    `${environment.apiBaseUrl}/api/jd-review/candidate/${jdId}/${candidateId}/attempts`
  );
}

getAttemptQuestions(scheduleId: number, candidateId: number, attemptNo: number): Observable<AttemptQuestion[]> {
  return this.http.get<AttemptQuestion[]>(
    `${environment.apiBaseUrl}/api/jd-review/candidate/${scheduleId}/${candidateId}/attempt/${attemptNo}/questions`
  );
}
updateCandidateStatus(scheduleId: number, candidateId: number, status: string): Observable<any> {
  return this.http.patch(
    `${environment.apiBaseUrl}/api/jd-review/candidate/${scheduleId}/${candidateId}/status`,
    { status }
  );
}
}