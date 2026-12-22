import { Test } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { QuizzesService } from '../quizzes.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';

describe('QuizzesService', () => {
  let service: QuizzesService;
  let prisma: any;

  const sampleQuiz = {
    id: 'q1',
    title: 'Networking Basics',
    passScorePct: 70,
    questions: [
      { id: 'qq1', prompt: 'What does IP stand for?', optionsJson: ['Internet Protocol', 'Internal Process', 'Input Port'], correctIndex: 0, order: 0 },
      { id: 'qq2', prompt: 'What port does HTTPS use?', optionsJson: ['80', '443', '21'], correctIndex: 1, order: 1 },
      { id: 'qq3', prompt: 'What does DNS resolve?', optionsJson: ['Domain names to IPs', 'Passwords', 'Nothing'], correctIndex: 0, order: 2 },
    ],
  };

  beforeEach(async () => {
    prisma = {
      quiz: { findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn() },
      quizAttempt: { create: jest.fn(), findMany: jest.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        QuizzesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { record: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(QuizzesService);
  });

  describe('getForTaking', () => {
    it('never includes correctIndex in the payload a learner receives to take the quiz', async () => {
      prisma.quiz.findUnique.mockResolvedValue(sampleQuiz);

      const result = await service.getForTaking('q1');

      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain('correctIndex');
      expect(result.questions).toHaveLength(3);
      expect(result.questions[0]).toEqual({ id: 'qq1', prompt: 'What does IP stand for?', options: sampleQuiz.questions[0].optionsJson });
    });
  });

  describe('submitAttempt (server-side grading)', () => {
    it('grades correctly against the stored answer key, ignoring what the client claims', async () => {
      prisma.quiz.findUnique.mockResolvedValue(sampleQuiz);
      prisma.quizAttempt.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'attempt1', ...data }));

      const result = await service.submitAttempt('q1', 'user1', { answers: [0, 0, 0] });

      expect(result.scorePct).toBe(67);
      expect(result.passed).toBe(false);
      expect(result.results[0].correct).toBe(true);
      expect(result.results[1].correct).toBe(false);
      expect(result.results[2].correct).toBe(true);
    });

    it('marks a perfect score as passed and stores the attempt', async () => {
      prisma.quiz.findUnique.mockResolvedValue(sampleQuiz);
      prisma.quizAttempt.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'attempt2', ...data }));

      const result = await service.submitAttempt('q1', 'user1', { answers: [0, 1, 0] });

      expect(result.scorePct).toBe(100);
      expect(result.passed).toBe(true);
      expect(prisma.quizAttempt.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ scorePct: 100, passed: true }) }),
      );
    });

    it('rejects an answer array of the wrong length rather than silently mis-grading', async () => {
      prisma.quiz.findUnique.mockResolvedValue(sampleQuiz);
      await expect(service.submitAttempt('q1', 'user1', { answers: [0, 1] })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('reveals the correct answer key only inside the post-submission result, after grading', async () => {
      prisma.quiz.findUnique.mockResolvedValue(sampleQuiz);
      prisma.quizAttempt.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'attempt3', ...data }));

      const result = await service.submitAttempt('q1', 'user1', { answers: [0, 1, 0] });

      expect(result.results[0].correctIndex).toBe(0);
      expect(result.results[1].correctIndex).toBe(1);
    });
  });
});
