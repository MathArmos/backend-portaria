import { InMemoryTenantRepository } from '../../modules/tenant/repositories/in-memory/InMemoryTenantRepository';
import InMemoryCondominiumRepository from '../../modules/condominium/repositories/in-memory/InMemoryCondominiumRepository';
import InMemoryCondominiumRulesRepository from '../../modules/condominium/repositories/in-memory/InMemoryCondominiumRulesRepository';
import InMemoryResidentRepository from '../../modules/resident/repositories/in-memory/InMemoryResidentRepository';
import InMemoryOperatorRepository from '../../modules/operator/repositories/in-memory/InMemoryOperatorRepository';
import { InMemoryApartmentRepository } from '../../modules/apartment/repositories/in-memory/InMemoryApartmentRepository';
import { Tenant } from '../../modules/tenant/models/Tenant';
import { Condominium } from '../../modules/condominium/models/Condominium';
import { CondominiumRules } from '../../modules/condominium/models/CondominiumRules';
import { Resident } from '../../modules/resident/models/Resident';
import { Operator } from '../../modules/operator/models/Operator';
import { Apartment } from '../../modules/apartment/models/Apartment';

interface SeedRepos {
  tenantRepo: InMemoryTenantRepository;
  condominiumRepo: InMemoryCondominiumRepository;
  rulesRepo: InMemoryCondominiumRulesRepository;
  residentRepo: InMemoryResidentRepository;
  operatorRepo: InMemoryOperatorRepository;
  apartmentRepo: InMemoryApartmentRepository;
}

interface SeedResult {
  tenantA: Tenant;
  tenantB: Tenant;
  condoA: Condominium;
  condoB: Condominium;
  rulesA: CondominiumRules;
  rulesB: CondominiumRules;
  apartmentA: Apartment;
  apartmentB: Apartment;
  residentA: Resident;
  residentB: Resident;
  operatorA: Operator;
  operatorB: Operator;
}

export async function seedTwoTenants(repos: SeedRepos): Promise<SeedResult> {

  const tenantA = await repos.tenantRepo.create({
    document: '11111111000111',
    name: 'Tenant Alpha',
    slug: 'tenant-alpha',
    email: 'alpha@test.com',
    passwordHash: 'hash_alpha',
    active: true,
  });

  const tenantB = await repos.tenantRepo.create({
    document: '22222222000122',
    name: 'Tenant Beta',
    slug: 'tenant-beta',
    email: 'beta@test.com',
    passwordHash: 'hash_beta',
    active: true,
  });

  const condoA = await repos.condominiumRepo.create({
    tenantId: tenantA.id,
    name: 'Condo Alpha',
    active: true,
  });

  const condoB = await repos.condominiumRepo.create({
    tenantId: tenantB.id,
    name: 'Condo Beta',
    active: true,
  });

  const rulesA = await repos.rulesRepo.create({
    tenantId: tenantA.id,
    condominiumId: condoA.id,
    faqContent: 'FAQ_A',
  });

  const rulesB = await repos.rulesRepo.create({
    tenantId: tenantB.id,
    condominiumId: condoB.id,
    faqContent: 'FAQ_B',
  });

  const apartmentA = await repos.apartmentRepo.create({
    tenantId: tenantA.id,
    condominiumId: condoA.id,
    identifier: '101',
    block: null,
    floor: null,
    type: 'APARTMENT',
  });

  const apartmentB = await repos.apartmentRepo.create({
    tenantId: tenantB.id,
    condominiumId: condoB.id,
    identifier: '202',
    block: null,
    floor: null,
    type: 'APARTMENT',
  });

  const residentA = await repos.residentRepo.create({
    tenantId: tenantA.id,
    condominiumId: condoA.id,
    name: 'Resident Alpha',
    apartmentId: apartmentA.id,
    phone: '5511900000001',
  });

  const residentB = await repos.residentRepo.create({
    tenantId: tenantB.id,
    condominiumId: condoB.id,
    name: 'Resident Beta',
    apartmentId: apartmentB.id,
    phone: '5511900000002',
  });

  const operatorA = await repos.operatorRepo.create({
    tenantId: tenantA.id,
    name: 'Operator Alpha',
    email: 'op-alpha@test.com',
    passwordHash: 'ophash_alpha',
    phone: '5511800000001',
    role: 'OPERATOR',
  });

  const operatorB = await repos.operatorRepo.create({
    tenantId: tenantB.id,
    name: 'Operator Beta',
    email: 'op-beta@test.com',
    passwordHash: 'ophash_beta',
    phone: '5511800000002',
    role: 'OPERATOR',
  });

  return {
    tenantA,
    tenantB,
    condoA,
    condoB,
    rulesA,
    rulesB,
    apartmentA,
    apartmentB,
    residentA,
    residentB,
    operatorA,
    operatorB,
  };
}
