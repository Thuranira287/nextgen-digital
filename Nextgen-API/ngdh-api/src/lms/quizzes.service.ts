import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateQuizDto, SubmitQuizAttemptDto } from './dto/lms.dto';

@Injectable()
export class QuizzesService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async listForLesson(lessonId: string) {
    return this.prisma.quiz.findMany({ where: { lessonId }, select: { id: true, title: true, passScorePct: true, createdAt: true } });
  }

  /**
   * Returns a quiz for a learner to TAKE — questions and options, but never
   * `correctIndex`. Scoring happens entirely server-side in submitAttempt()
   * so the answer key never has to leave the server to grade a quiz.
   */
  async getForTaking(quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: { orderBy: { order: 'asc' } } },
    });
    if (!quiz) throw new NotFoundException('Quiz not found');

    return {
      id: quiz.id,
      title: quiz.title,
      passScorePct: quiz.passScorePct,
      questions: quiz.questions.map((q: any) => ({ id: q.id, prompt: q.prompt, options: q.optionsJson })),
    };
  }

  async create(dto: CreateQuizDto, actingUserId: string) {
    const quiz = await this.prisma.quiz.create({
      data: {
        lessonId: dto.lessonId,
        title: dto.title,
        passScorePct: dto.passScorePct ?? 70,
        questions: {
          create: dto.questions.map((q, i) => ({
            prompt: q.prompt,
            optionsJson: q.options,
            correctIndex: q.correctIndex,
            order: i,
          })),
        },
      },
      include: { questions: true },
    });
    await this.audit.record({ userId: actingUserId, action: 'quiz.created', entityType: 'Quiz', entityId: quiz.id });
    return quiz;
  }

  /**
   * Grades an attempt entirely server-side against the stored answer key —
   * `answers` from the client are just an array of selected indices, in
   * question order; nothing about correctness is trusted from the client.
   */
  async submitAttempt(quizId: string, userId: string, dto: SubmitQuizAttemptDto) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: { orderBy: { order: 'asc' } } },
    });
    if (!quiz) throw new NotFoundException('Quiz not found');
    if (dto.answers.length !== quiz.questions.length) {
      throw new BadRequestException(`Expected ${quiz.questions.length} answers, got ${dto.answers.length}`);
    }

    let correct = 0;
    const perQuestionResult = quiz.questions.map((q: any, i: number) => {
      const isCorrect = dto.answers[i] === q.correctIndex;
      if (isCorrect) correct++;
      return { questionId: q.id, correct: isCorrect, correctIndex: q.correctIndex };
    });

    const scorePct = Math.round((correct / quiz.questions.length) * 100);
    const passed = scorePct >= quiz.passScorePct;

    const attempt = await this.prisma.quizAttempt.create({
      data: { quizId, userId, answersJson: dto.answers, scorePct, passed, completedAt: new Date() },
    });

    await this.audit.record({ userId, action: 'quiz.attempt_submitted', entityType: 'QuizAttempt', entityId: attempt.id, metadata: { scorePct, passed } });

    return { attemptId: attempt.id, scorePct, passed, passScorePct: quiz.passScorePct, results: perQuestionResult };
  }

  async myAttempts(quizId: string, userId: string) {
    return this.prisma.quizAttempt.findMany({ where: { quizId, userId }, orderBy: { startedAt: 'desc' } });
  }
}
