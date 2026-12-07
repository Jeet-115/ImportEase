import { v4 as uuidv4 } from "uuid";
import {
  mutateCollection,
  readCollection,
} from "../storage/fileStore.js";

const COLLECTION_KEY = "cashHeads";

export const findAll = async () => readCollection(COLLECTION_KEY);

export const findByCompany = async (companyId) => {
  const all = await readCollection(COLLECTION_KEY);
  return all.filter((item) => item.companyId === companyId);
};

export const findById = async (id) => {
  const items = await readCollection(COLLECTION_KEY);
  return items.find((item) => item._id === id) || null;
};

export const create = async (payload) =>
  mutateCollection(COLLECTION_KEY, (items) => {
    const now = new Date().toISOString();
    const record = {
      _id: uuidv4(),
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    return { nextData: [...items, record], result: record };
  });

export const createMany = async (payloads) =>
  mutateCollection(COLLECTION_KEY, (items) => {
    const now = new Date().toISOString();
    const newRecords = payloads.map((payload) => ({
      _id: uuidv4(),
      ...payload,
      createdAt: now,
      updatedAt: now,
    }));
    return { nextData: [...items, ...newRecords], result: newRecords };
  });

export const updateById = async (id, updates) =>
  mutateCollection(COLLECTION_KEY, (items) => {
    const index = items.findIndex((item) => item._id === id);
    if (index === -1) {
      return { nextData: items, result: null, skipWrite: true };
    }

    const now = new Date().toISOString();
    const updated = {
      ...items[index],
      ...updates,
      updatedAt: now,
    };

    const nextData = [...items];
    nextData[index] = updated;
    return { nextData, result: updated };
  });

export const deleteById = async (id) =>
  mutateCollection(COLLECTION_KEY, (items) => {
    const nextData = items.filter((item) => item._id !== id);
    const removed = items.length !== nextData.length;

    return {
      nextData,
      result: removed ? true : null,
      skipWrite: !removed,
    };
  });

export const deleteByCompany = async (companyId) =>
  mutateCollection(COLLECTION_KEY, (items) => {
    const nextData = items.filter((item) => item.companyId !== companyId);
    const removed = items.length !== nextData.length;

    return {
      nextData,
      result: removed,
      skipWrite: !removed,
    };
  });
