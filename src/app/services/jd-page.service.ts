import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment.service';
// import { environment } from '../../environments/environment.service';

export interface EligibleAssessment {
  schedule_id: number;
  jd_id: number;
  jd_title: string;
  panel_id: number;
  course_id: number;
  year: string;
  course_program: string;
  endfinaldate: string | null;
}

@Injectable({ providedIn: 'root' })
export class JdPageService {
  constructor(private http: HttpClient) {}

  getEligibleAssessmentsByEmail(email: string): Observable<EligibleAssessment[]> {
    return this.http.get<EligibleAssessment[]>(
      `${environment.apiBaseUrl}/api/jd-schedule/eligible-by-email/${encodeURIComponent(email)}`
    );
  }
}