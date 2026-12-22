import { Field, ObjectType, Int } from '@nestjs/graphql';

@ObjectType()
export class CourseCohortType {
  @Field() id!: string;
  @Field() label!: string;
  @Field() startDate!: Date;
  @Field() endDate!: Date;
  @Field(() => Int) capacity!: number;
  @Field({ nullable: true }) location?: string;
}

@ObjectType()
export class CourseType {
  @Field() id!: string;
  @Field() slug!: string;
  @Field() title!: string;
  @Field() description!: string;
  @Field() level!: string;
  @Field(() => Int) durationWeeks!: number;
  @Field(() => Int) priceCents!: number;
  @Field(() => [CourseCohortType], { nullable: true }) cohorts?: CourseCohortType[];
}

@ObjectType()
export class BlogPostType {
  @Field() id!: string;
  @Field() slug!: string;
  @Field() title!: string;
  @Field() excerpt!: string;
  @Field({ nullable: true }) coverImageUrl?: string;
  @Field({ nullable: true }) category?: string;
  @Field() source!: string;
  @Field({ nullable: true }) externalUrl?: string;
  @Field({ nullable: true }) externalSourceName?: string;
  @Field() authorName!: string;
  @Field({ nullable: true }) publishedAt?: Date;
}

@ObjectType()
export class SearchResultType {
  @Field() type!: string;
  @Field() id!: string;
  @Field() title!: string;
  @Field() excerpt!: string;
  @Field() url!: string;
}
