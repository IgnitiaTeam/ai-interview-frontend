import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { EligibleAssessment, JdPageService } from '../../services/jd-page.service';
import Swal from 'sweetalert2';
// import { EligibleAssessment, JdPageService } from '../services/jd-page.service';
// import { JdPageService, EligibleAssessment } from './jd-page.service';

@Component({
  selector: 'app-jd-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './jd-page.component.html',
  styleUrl: './jd-page.component.css'
})
export class JdPageComponent implements OnInit {

  assessments: EligibleAssessment[] = [];
  loading = true;
  errorMsg = '';

  constructor(
    private jdPageService: JdPageService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    const email = this.route.snapshot.queryParamMap.get('email');

    if (!email) {
      this.errorMsg = 'Candidate not found. Please log in again.';
      this.loading = false;
      return;
    }

    this.jdPageService.getEligibleAssessmentsByEmail(email).subscribe({
      next: (data) => {

        console.log('Eligible assessments:', data);

        this.loading = false;

        // No eligible assessments found
        if (!data || data.length === 0) {

          this.assessments = [];

          Swal.fire({
            icon: 'info',
            title: 'No Assessment Found',
            text: 'There are currently no JD assessments available for you.',
            confirmButtonText: 'OK',
            allowOutsideClick: false
          });

          return;
        }

        // Assessments found
        this.assessments = data;
        this.errorMsg = '';
      },

      error: (err) => {

        console.error(
          '❌ Failed to load eligible assessments:',
          err
        );

        this.assessments = [];
        this.loading = false;

        this.errorMsg =
          'Failed to load assessments. Please try again later.';
      }
    });
  }

  startAssessment(item: EligibleAssessment): void {

    const email =
      this.route.snapshot.queryParamMap.get('email');

    if (!email) {
      this.errorMsg =
        'Candidate information not found. Please log in again.';
      return;
    }

    this.router.navigate(
      ['/jd-assessment', item.schedule_id],
      {
        queryParams: {
          email: email
        }
      }
    );
  }
}