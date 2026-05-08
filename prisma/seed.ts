/**
 * ShiftGenie 2.0 - Database Seed Script
 * Creates sample data for development:
 * - 1 Facility
 * - 2 Managers
 * - 5 Nurses
 * - 10 Shifts
 * - Unit codes for common nursing departments
 */

import { PrismaClient, UserRole, ShiftType, PayTier, ShiftStatus } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

// Helper to generate invite code
function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Helper to add days to a date
function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// Helper to create shift times
function createShiftTimes(date: Date, shiftType: ShiftType): { startTime: Date; endTime: Date; durationHours: number } {
  const startTime = new Date(date);
  const endTime = new Date(date);

  switch (shiftType) {
    case ShiftType.DAY:
      startTime.setHours(7, 0, 0, 0);
      endTime.setHours(19, 0, 0, 0);
      return { startTime, endTime, durationHours: 12 };
    case ShiftType.EVENING:
      startTime.setHours(15, 0, 0, 0);
      endTime.setHours(23, 0, 0, 0);
      return { startTime, endTime, durationHours: 8 };
    case ShiftType.NIGHT:
      startTime.setHours(19, 0, 0, 0);
      endTime.setHours(7, 0, 0, 0);
      endTime.setDate(endTime.getDate() + 1);
      return { startTime, endTime, durationHours: 12 };
    default:
      startTime.setHours(7, 0, 0, 0);
      endTime.setHours(19, 0, 0, 0);
      return { startTime, endTime, durationHours: 12 };
  }
}

async function main() {
  console.log('🌱 Starting database seed...\n');

  // Clean existing data (in reverse dependency order)
  console.log('🧹 Cleaning existing data...');
  await prisma.notification.deleteMany();
  await prisma.swapHistory.deleteMany();
  await prisma.swapOffer.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.unitCode.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.facility.deleteMany();
  console.log('✅ Data cleaned\n');

  // Create Facility
  console.log('🏥 Creating facility...');
  const facility = await prisma.facility.create({
    data: {
      name: 'Sunrise Senior Living - Oakwood',
      inviteCode: generateInviteCode(),
      managerId: '', // Will be updated after manager creation
      autoApproveEnabled: false,
      approvalTier: 'MANAGER',
      requireEqualHours: true,
      allowCrossUnit: false,
      maxActiveRequests: 3,
      coinExpirationDays: 90,
    },
  });
  console.log(`✅ Created facility: ${facility.name} (ID: ${facility.id})\n`);

  // Create Unit Codes
  console.log('📋 Creating unit codes...');
  const unitCodes = await prisma.unitCode.createMany({
    data: [
      {
        code: 'MED-SURG',
        name: 'Medical Surgical',
        requiredRoles: ['RN', 'LPN', 'CNA'],
        facilityId: facility.id,
      },
      {
        code: 'ICU',
        name: 'Intensive Care Unit',
        requiredRoles: ['RN', 'CNA'],
        facilityId: facility.id,
      },
      {
        code: 'LTC',
        name: 'Long Term Care',
        requiredRoles: ['RN', 'LPN', 'CNA'],
        facilityId: facility.id,
      },
      {
        code: 'REHAB',
        name: 'Rehabilitation',
        requiredRoles: ['RN', 'LPN', 'CNA'],
        facilityId: facility.id,
      },
      {
        code: 'MEMORY',
        name: 'Memory Care',
        requiredRoles: ['RN', 'LPN', 'CNA'],
        facilityId: facility.id,
      },
    ],
  });
  console.log(`✅ Created ${unitCodes.count} unit codes\n`);

  // Hash password for all users
  const defaultPassword = await hash('password123', 12);

  // Create Managers
  console.log('👔 Creating managers...');
  const manager1 = await prisma.user.create({
    data: {
      email: 'sarah.johnson@sunrise-oakwood.com',
      name: 'Sarah Johnson',
      password: defaultPassword,
      role: UserRole.MANAGER,
      employeeId: 'EMP001',
      reportedRole: 'RN',
      qualifiedUnits: ['MED-SURG', 'ICU', 'LTC', 'REHAB', 'MEMORY'],
      preferredUnits: ['MED-SURG', 'LTC'],
      neverUnits: [],
      shiftCoins: 0,
      totalCoinsEarned: 0,
      totalCoinsBurned: 0,
      activeRequestCount: 0,
      facilityId: facility.id,
    },
  });

  const manager2 = await prisma.user.create({
    data: {
      email: 'michael.chen@sunrise-oakwood.com',
      name: 'Michael Chen',
      password: defaultPassword,
      role: UserRole.MANAGER,
      employeeId: 'EMP002',
      reportedRole: 'RN',
      qualifiedUnits: ['MED-SURG', 'ICU', 'LTC', 'REHAB', 'MEMORY'],
      preferredUnits: ['ICU', 'REHAB'],
      neverUnits: [],
      shiftCoins: 0,
      totalCoinsEarned: 0,
      totalCoinsBurned: 0,
      activeRequestCount: 0,
      facilityId: facility.id,
    },
  });
  console.log(`✅ Created 2 managers: ${manager1.name}, ${manager2.name}\n`);

  // Update facility with primary manager
  await prisma.facility.update({
    where: { id: facility.id },
    data: { managerId: manager1.id },
  });

  // Create Nurses
  console.log('👩‍⚕️ Creating nurses...');
  const nurses = await Promise.all([
    prisma.user.create({
      data: {
        email: 'jessica.martinez@sunrise-oakwood.com',
        name: 'Jessica Martinez',
        password: defaultPassword,
        role: UserRole.NURSE,
        employeeId: 'EMP003',
        reportedRole: 'RN',
        qualifiedUnits: ['MED-SURG', 'LTC', 'REHAB'],
        preferredUnits: ['MED-SURG'],
        neverUnits: ['MEMORY'],
        shiftCoins: 50,
        totalCoinsEarned: 75,
        totalCoinsBurned: 25,
        activeRequestCount: 0,
        facilityId: facility.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'david.wilson@sunrise-oakwood.com',
        name: 'David Wilson',
        password: defaultPassword,
        role: UserRole.NURSE,
        employeeId: 'EMP004',
        reportedRole: 'LPN',
        qualifiedUnits: ['LTC', 'MEMORY', 'REHAB'],
        preferredUnits: ['LTC', 'MEMORY'],
        neverUnits: ['ICU'],
        shiftCoins: 35,
        totalCoinsEarned: 50,
        totalCoinsBurned: 15,
        activeRequestCount: 1,
        facilityId: facility.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'amanda.thompson@sunrise-oakwood.com',
        name: 'Amanda Thompson',
        password: defaultPassword,
        role: UserRole.NURSE,
        employeeId: 'EMP005',
        reportedRole: 'CNA',
        qualifiedUnits: ['MED-SURG', 'LTC', 'MEMORY', 'REHAB'],
        preferredUnits: ['LTC', 'MEMORY'],
        neverUnits: ['ICU'],
        shiftCoins: 60,
        totalCoinsEarned: 80,
        totalCoinsBurned: 20,
        activeRequestCount: 0,
        facilityId: facility.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'robert.garcia@sunrise-oakwood.com',
        name: 'Robert Garcia',
        password: defaultPassword,
        role: UserRole.NURSE,
        employeeId: 'EMP006',
        reportedRole: 'RN',
        qualifiedUnits: ['ICU', 'MED-SURG', 'REHAB'],
        preferredUnits: ['ICU', 'REHAB'],
        neverUnits: ['MEMORY'],
        shiftCoins: 45,
        totalCoinsEarned: 60,
        totalCoinsBurned: 15,
        activeRequestCount: 0,
        facilityId: facility.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'lisa.brown@sunrise-oakwood.com',
        name: 'Lisa Brown',
        password: defaultPassword,
        role: UserRole.NURSE,
        employeeId: 'EMP007',
        reportedRole: 'LPN',
        qualifiedUnits: ['MED-SURG', 'LTC', 'REHAB'],
        preferredUnits: ['REHAB'],
        neverUnits: ['ICU', 'MEMORY'],
        shiftCoins: 25,
        totalCoinsEarned: 40,
        totalCoinsBurned: 15,
        activeRequestCount: 1,
        facilityId: facility.id,
      },
    }),
  ]);
  console.log(`✅ Created ${nurses.length} nurses\n`);

  // Create Shifts
  console.log('📅 Creating shifts...');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const shiftData = [
    // Jessica's shifts
    {
      owner: nurses[0],
      date: addDays(today, 2),
      shiftType: ShiftType.DAY,
      unitCode: 'MED-SURG',
      payTier: PayTier.BASE,
      requiredRole: 'RN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Family event - need to attend my sister\'s wedding',
    },
    {
      owner: nurses[0],
      date: addDays(today, 5),
      shiftType: ShiftType.NIGHT,
      unitCode: 'MED-SURG',
      payTier: PayTier.WEEKEND_NIGHT,
      requiredRole: 'RN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Doctor appointment scheduled',
    },
    // David's shifts
    {
      owner: nurses[1],
      date: addDays(today, 1),
      shiftType: ShiftType.EVENING,
      unitCode: 'LTC',
      payTier: PayTier.BASE,
      requiredRole: 'LPN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Childcare issue - need evening off',
    },
    {
      owner: nurses[1],
      date: addDays(today, 4),
      shiftType: ShiftType.DAY,
      unitCode: 'MEMORY',
      payTier: PayTier.WEEKEND_DAY,
      requiredRole: 'LPN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Weekend trip planned',
    },
    // Amanda's shifts
    {
      owner: nurses[2],
      date: addDays(today, 3),
      shiftType: ShiftType.DAY,
      unitCode: 'LTC',
      payTier: PayTier.BASE,
      requiredRole: 'CNA',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Personal day needed',
    },
    {
      owner: nurses[2],
      date: addDays(today, 6),
      shiftType: ShiftType.NIGHT,
      unitCode: 'MEMORY',
      payTier: PayTier.WEEKEND_NIGHT,
      requiredRole: 'CNA',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Attending nursing conference',
    },
    // Robert's shifts
    {
      owner: nurses[3],
      date: addDays(today, 2),
      shiftType: ShiftType.DAY,
      unitCode: 'ICU',
      payTier: PayTier.BASE,
      requiredRole: 'RN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Continuing education class',
    },
    {
      owner: nurses[3],
      date: addDays(today, 7),
      shiftType: ShiftType.NIGHT,
      unitCode: 'REHAB',
      payTier: PayTier.WEEKEND_NIGHT,
      requiredRole: 'RN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Family visiting from out of town',
    },
    // Lisa's shifts
    {
      owner: nurses[4],
      date: addDays(today, 1),
      shiftType: ShiftType.EVENING,
      unitCode: 'REHAB',
      payTier: PayTier.BASE,
      requiredRole: 'LPN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'School event for my child',
    },
    {
      owner: nurses[4],
      date: addDays(today, 8),
      shiftType: ShiftType.DAY,
      unitCode: 'MED-SURG',
      payTier: PayTier.HOLIDAY,
      requiredRole: 'LPN',
      status: ShiftStatus.AVAILABLE,
      requestReason: 'Holiday plans with family',
    },
  ];

  const createdShifts = [];
  for (const shift of shiftData) {
    const { startTime, endTime, durationHours } = createShiftTimes(shift.date, shift.shiftType);
    
    const createdShift = await prisma.shift.create({
      data: {
        ownerId: shift.owner.id,
        facilityId: facility.id,
        date: shift.date,
        startTime,
        endTime,
        durationHours,
        shiftType: shift.shiftType,
        unitCode: shift.unitCode,
        payTier: shift.payTier,
        requiredRole: shift.requiredRole,
        status: shift.status,
        requestReason: shift.requestReason,
        flexibility: {
          minDuration: durationHours * 0.8,
          acceptableUnits: [shift.unitCode],
          acceptableTiers: [shift.payTier, PayTier.BASE],
        },
        requiresApproval: false,
      },
    });
    createdShifts.push(createdShift);
  }
  console.log(`✅ Created ${createdShifts.length} shifts\n`);

  // Create some notifications for users
  console.log('🔔 Creating notifications...');
  await prisma.notification.createMany({
    data: [
      {
        userId: nurses[0].id,
        type: 'SYSTEM_ALERT',
        title: 'Welcome to ShiftGenie!',
        message: 'You have 50 ShiftCoins to start trading shifts with your colleagues.',
        read: false,
        data: { coins: 50 },
      },
      {
        userId: nurses[1].id,
        type: 'SYSTEM_ALERT',
        title: 'Welcome to ShiftGenie!',
        message: 'You have 35 ShiftCoins to start trading shifts with your colleagues.',
        read: true,
        data: { coins: 35 },
      },
      {
        userId: manager1.id,
        type: 'MANAGER_APPROVAL_NEEDED',
        title: 'New Shift Swap Request',
        message: 'A swap request requires your approval. Please review in the admin dashboard.',
        read: false,
        data: { pendingApprovals: 2 },
      },
    ],
  });
  console.log('✅ Created 3 notifications\n');

  // Print summary
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║              🎉 SEED COMPLETED SUCCESSFULLY! 🎉               ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  Facility: Sunrise Senior Living - Oakwood                   ║');
  console.log('║  Invite Code:', facility.inviteCode.padEnd(43), '║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  USERS CREATED:                                              ║');
  console.log('║    • Managers (2):                                           ║');
  console.log('║      - sarah.johnson@sunrise-oakwood.com (password123)       ║');
  console.log('║      - michael.chen@sunrise-oakwood.com (password123)        ║');
  console.log('║    • Nurses (5):                                             ║');
  console.log('║      - jessica.martinez@sunrise-oakwood.com (password123)    ║');
  console.log('║      - david.wilson@sunrise-oakwood.com (password123)        ║');
  console.log('║      - amanda.thompson@sunrise-oakwood.com (password123)     ║');
  console.log('║      - robert.garcia@sunrise-oakwood.com (password123)       ║');
  console.log('║      - lisa.brown@sunrise-oakwood.com (password123)          ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  UNIT CODES (5): MED-SURG, ICU, LTC, REHAB, MEMORY           ║');
  console.log('║  SHIFTS CREATED: 10 (various dates and types)                ║');
  console.log('║  NOTIFICATIONS: 3                                            ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
