import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding AlmaLink database with authentic MES IMCC data...");

  // 1. Seed Roles
  const roles = [
    { name: "SUPER_ADMIN" },
    { name: "COLLEGE_ADMIN" },
    { name: "CELL_COORDINATOR" },
    { name: "ALUMNI" },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    });
  }
  console.log("✅ Roles seeded (SUPER_ADMIN, COLLEGE_ADMIN, CELL_COORDINATOR, ALUMNI)");

  const roleRecords = await prisma.role.findMany();
  const roleMap = new Map(roleRecords.map((r) => [r.name, r.roleId]));

  // Default Password Hash for seeded test users: "Imcc@2026"
  const defaultPasswordHash = await bcrypt.hash("Imcc@2026", 10);

  // 2. Seed College Administrator (Dr. Anjali Joshi - HOD & Admin)
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@imcc.mespune.in" },
    update: {},
    create: {
      roleId: roleMap.get("COLLEGE_ADMIN")!,
      email: "admin@imcc.mespune.in",
      passwordHash: defaultPasswordHash,
      fullName: "Dr. Anjali Joshi",
      phone: "9822012345",
      status: "ACTIVE",
    },
  });
  console.log("✅ College Administrator seeded: Dr. Anjali Joshi (admin@imcc.mespune.in)");

  // 3. Seed College Cells
  const cells = [
    {
      name: "Technical & Co-curricular Cell",
      code: "TECH",
      description: "Organizes coding hackathons, technical symposiums, and software workshops.",
      headStaffId: adminUser.userId,
    },
    {
      name: "Placement & Career Guidance Cell",
      code: "PLACE",
      description: "Coordinates campus placement drives, mock interviews, and career counseling.",
      headStaffId: adminUser.userId,
    },
    {
      name: "Cultural & Arts Cell",
      code: "CULT",
      description: "Coordinates annual college festivals, theatrical, and musical showcases.",
      headStaffId: adminUser.userId,
    },
    {
      name: "Sports & Athletics Cell",
      code: "SPORTS",
      description:
        "Organizes inter-collegiate tournaments, cricket leagues, and fitness initiatives.",
      headStaffId: adminUser.userId,
    },
    {
      name: "Entrepreneurship & Innovation Cell",
      code: "ECELL",
      description: "Incubates student startup ventures and facilitates angel investor sessions.",
      headStaffId: adminUser.userId,
    },
  ];

  for (const cell of cells) {
    await prisma.cell.upsert({
      where: { code: cell.code },
      update: {},
      create: cell,
    });
  }
  console.log("✅ College Cells seeded (TECH, PLACE, CULT, SPORTS, ECELL)");

  // 4. Seed Activity Categories
  const categories = [
    { name: "Guest Lecture & Keynote" },
    { name: "Hackathon & Coding Contest" },
    { name: "Mock Interview & Resume Clinic" },
    { name: "Project Mentoring" },
    { name: "Cultural & Sports Judging" },
    { name: "Panel Discussion" },
  ];

  for (const cat of categories) {
    await prisma.activityCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }
  console.log("✅ Activity Categories seeded");

  // 5. Seed Configurable Scoring Policies
  const policies = [
    {
      activityType: "Guest Lecture & Keynote",
      defaultPoints: 20,
      description: "Delivering a technical guest session or keynote address to students.",
      updatedById: adminUser.userId,
    },
    {
      activityType: "Hackathon & Coding Contest",
      defaultPoints: 15,
      description: "Judging or evaluating student hackathon submissions and live demos.",
      updatedById: adminUser.userId,
    },
    {
      activityType: "Mock Interview & Resume Clinic",
      defaultPoints: 15,
      description: "Conducting mock placement interviews and providing portfolio feedback.",
      updatedById: adminUser.userId,
    },
    {
      activityType: "Project Mentoring",
      defaultPoints: 10,
      description: "Guiding final year MCA/MBA capstone projects throughout the semester.",
      updatedById: adminUser.userId,
    },
    {
      activityType: "Cultural & Sports Judging",
      defaultPoints: 10,
      description: "Serving as external alumni judge during annual competitions.",
      updatedById: adminUser.userId,
    },
    {
      activityType: "Panel Discussion",
      defaultPoints: 10,
      description: "Participating as industry expert panelist in academic roundtable forums.",
      updatedById: adminUser.userId,
    },
  ];

  for (const policy of policies) {
    await prisma.scoringPolicy.upsert({
      where: { activityType: policy.activityType },
      update: { defaultPoints: policy.defaultPoints },
      create: policy,
    });
  }
  console.log("✅ Scoring Policies seeded");

  console.log("\n🎉 Institutional baseline seed finished successfully!");
  console.log("🔑 Default Admin login: admin@imcc.mespune.in | Password: Imcc@2026");
}

main()
  .catch((e) => {
    console.error("❌ Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
