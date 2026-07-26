import { apiResponse, asyncHandler } from "../helpers/asyncHandler.js";
import { ApiError } from "../helpers/error.js";
import { prisma } from "../lib/prisma.js";

export const getAllStores = asyncHandler(async (req, res) => {
    const { search, limit = 10, page = 1, sort } = req.query;
    const { organizationId } = req.query;

    const pageNumber = parseInt(page, 10);
    const limitNumber = parseInt(limit, 10);
    const skip = (pageNumber - 1) * limitNumber;

    const where = { deletedAt: null };

    if (organizationId) {
        where.organizationId = organizationId;
    }

    if (search) {
        where.OR = [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
            { address: { contains: search, mode: 'insensitive' } },
            { city: { contains: search, mode: 'insensitive' } },
            { state: { contains: search, mode: 'insensitive' } },
            { country: { contains: search, mode: 'insensitive' } },
            { postalCode: { contains: search, mode: 'insensitive' } },
        ];
    }

    const orderBy = {};
    if (sort) {
        const [field, direction] = sort.split(':');
        orderBy[field] = direction === 'desc' ? 'desc' : 'asc';
    }

    const [stores, totalCount] = await prisma.$transaction([
        prisma.store.findMany({
            where,
            include: {
                organization: {
                    select: { id: true, name: true, slug: true },
                },
            },
            take: limitNumber,
            skip,
            orderBy,
        }),
        prisma.store.count({ where }),
    ]);

    if (!stores) throw ApiError.notFound('No stores found');

    if (stores.length === 0) {
        return apiResponse(res, 200, false, 'No stores found', []);
    }

    const totalPages = Math.ceil(totalCount / limitNumber);

    const pagination = {
        totalCount,
        totalPages,
        currentPage: pageNumber,
        limit: limitNumber,
    };

    return apiResponse(res, 200, true, 'Stores fetched successfully', { stores, pagination });
});

export const createStore = asyncHandler(async (req, res) => {
    const { organizationId, name, type, address, city, state, country, postalCode, phone, email, isActive } = req.body;

    if (!organizationId || !name) throw ApiError.badRequest('Organization ID and Store name are required');

    const existingOrganization = await prisma.organization.findUnique({
        where: { id: organizationId, deletedAt: null },
    });

    if (!existingOrganization) throw ApiError.notFound('Organization not found');

    if (type && !['RETAIL_STORE', 'WAREHOUSE', 'POPUP'].includes(type)) {
        throw ApiError.badRequest('Invalid store type. Must be RETAIL_STORE, WAREHOUSE, or POPUP');
    }

    const store = await prisma.$transaction(async (tx) => {
        const result = await tx.store.create({
            data: {
                organizationId,
                name,
                type: type ?? 'RETAIL_STORE',
                address: address ?? null,
                city: city ?? null,
                state: state ?? null,
                country: country ?? 'Pakistan',
                postalCode: postalCode ?? null,
                phone: phone ?? null,
                email: email ?? null,
                isActive: isActive ?? true,
            },
        });

        await tx.auditLog.create({
            data: {
                action: "store:create",
                entityType: "store",
                entityId: result.id,
                userId: req.user?.id ?? null,
                organizationId: result.organizationId,
                oldValues: {},
                newValues: result,
                ipAddress: req.ip ?? '',
            }
        });

        return result;
    });

    return apiResponse(res, 201, true, 'Store created successfully', store);
});

export const getStoreById = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!id) throw ApiError.badRequest('Store ID is required');

    const store = await prisma.store.findUnique({
        where: { id, deletedAt: null },
        include: {
            organization: {
                select: { id: true, name: true, slug: true },
            },
        },
    });

    if (!store) throw ApiError.notFound('Store not found');
    return apiResponse(res, 200, true, 'Store fetched successfully', store);
});

export const updateStore = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!id) throw ApiError.badRequest('Store ID is required');

    const { name, type, address, city, state, country, postalCode, phone, email, isActive } = req.body;

    const existingStore = await prisma.store.findUnique({
        where: { id, deletedAt: null },
    });

    if (!existingStore) throw ApiError.notFound('Store not found');

    if (Object.keys(req.body).length === 0) throw ApiError.badRequest('No fields to update');

    if (type && !['RETAIL_STORE', 'WAREHOUSE', 'POPUP'].includes(type)) {
        throw ApiError.badRequest('Invalid store type. Must be RETAIL_STORE, WAREHOUSE, or POPUP');
    }

    const updateData = {};

    if (name !== undefined) updateData.name = name;
    if (type !== undefined) updateData.type = type;
    if (address !== undefined) updateData.address = address;
    if (city !== undefined) updateData.city = city;
    if (state !== undefined) updateData.state = state;
    if (country !== undefined) updateData.country = country;
    if (postalCode !== undefined) updateData.postalCode = postalCode;
    if (phone !== undefined) updateData.phone = phone;
    if (email !== undefined) updateData.email = email;
    if (isActive !== undefined) updateData.isActive = isActive;

    const store = await prisma.$transaction(async (tx) => {
        const result = await tx.store.update({
            where: { id },
            data: updateData,
        });

        await tx.auditLog.create({
            data: {
                action: "store:update",
                entityType: "store",
                entityId: result.id,
                userId: req.user?.id ?? null,
                organizationId: result.organizationId,
                oldValues: existingStore,
                newValues: result,
                ipAddress: req.ip ?? '',
            }
        });

        return result;
    });

    return apiResponse(res, 200, true, 'Store updated successfully', store);
});

export const deleteStore = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!id) throw ApiError.badRequest('Store ID is required');

    const existingStore = await prisma.store.findUnique({
        where: { id, deletedAt: null },
    });

    if (!existingStore) throw ApiError.notFound('Store not found');

    const store = await prisma.$transaction(async (tx) => {
        const result = await tx.store.update({
            where: { id },
            data: {
                deletedAt: new Date(),
                isActive: false,
            },
        });

        await tx.auditLog.create({
            data: {
                action: "store:delete",
                entityType: "store",
                entityId: result.id,
                userId: req.user?.id ?? null,
                organizationId: result.organizationId,
                oldValues: existingStore,
                newValues: result,
                ipAddress: req.ip ?? '',
            }
        });

        return result;
    });

    return apiResponse(res, 200, true, 'Store deleted successfully', store);
});
