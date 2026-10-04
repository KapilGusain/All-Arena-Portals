import prisma from '../prisma';

export interface UserRecord {
  id: string;
  name: string;
}

export async function getValues(): Promise<UserRecord[]> {
  try {
    const turfs = await prisma.turf.findMany();
    return turfs.map((t) => ({ id: t.id, name: t.name }));
  } catch (error) {
    console.error('Failed to execute getValues query:', error);
    throw new Error('Database retrieval error');
  }
}

export async function dataa(): Promise<UserRecord[]> {
  return await getValues();
}
